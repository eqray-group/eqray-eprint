import { http } from '@/http/http'
import { useTokenStore } from '@/store/token'
import { getEnvBaseUrl } from '@/utils'

/** 文件转换状态：0 无需转换或已就绪 / 1 处理中 / 2 失败，具体取值以后端枚举为准 */
export const FILE_CONVERT_STATUS_TEXT: Record<number, string> = {
  0: '已就绪',
  1: '转换中',
  2: '转换失败',
}

/** 打印文件：上传后由服务端统计页数，DOCX 会转成 PDF */
export interface IPrintFile {
  id: string
  fileName: string
  fileExt: string
  fileSize: number
  pageCount: number
  convertStatus: number
  convertError: string
}

/**
 * 上传打印文件（multipart，字段名 file）
 * 转换失败不算上传失败，失败原因在返回的 convertError 里
 * @param filePath 本地临时文件路径
 * @returns 文件记录
 */
export function uploadPrintFile(filePath: string): Promise<IPrintFile> {
  const tokenStore = useTokenStore()
  const token = tokenStore.validToken

  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${getEnvBaseUrl()}/api/v1/client/print/files`,
      filePath,
      name: 'file',
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (res) => {
        try {
          const payload = JSON.parse(res.data) as {
            code: number
            message?: string
            data: IPrintFile
          }
          if (payload.code !== 0) {
            reject(new Error(payload.message || '上传失败'))
            return
          }
          resolve(payload.data)
        }
        catch {
          reject(new Error('上传结果解析失败'))
        }
      },
      fail: (err) => {
        reject(new Error(err.errMsg || '上传失败'))
      },
    })
  })
}

/**
 * 查询文件状态（转换结果）
 * @param id 文件 ID
 */
export function getPrintFile(id: string) {
  return http.get<IPrintFile>(`/api/v1/client/print/files/${id}`)
}

/**
 * 手动重试转换（服务器后续装了 LibreOffice 或源文件被替换时用）
 * @param id 文件 ID
 */
export function convertPrintFile(id: string) {
  return http.post<IPrintFile>(`/api/v1/client/print/files/${id}/convert`)
}
