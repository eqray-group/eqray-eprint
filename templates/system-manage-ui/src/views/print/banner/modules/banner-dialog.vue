<!-- 轮播图新增 / 编辑：门店传 0 表示全平台可见 -->
<template>
  <ElDialog
    v-model="dialogVisible"
    :title="bannerId ? '编辑轮播图' : '新增轮播图'"
    width="600px"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px">
      <ElFormItem label="所属门店">
        <ElSelect v-model="form.printShopId" class="w-full" filterable>
          <ElOption label="全平台（所有门店可见）" value="0" />
          <ElOption v-for="shop in shops" :key="shop.id" :label="shop.name" :value="shop.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="标题">
        <ElInput v-model="form.title" maxlength="64" placeholder="展示用，可留空" />
      </ElFormItem>
      <ElFormItem label="轮播图片" prop="imageUrl">
        <div class="w-full">
          <ElUpload
            class="banner-upload"
            :show-file-list="false"
            accept="image/*"
            :before-upload="beforeUpload"
            :http-request="handleUpload"
            :disabled="uploading"
          >
            <div v-if="form.imageUrl" class="banner-preview">
              <img :src="form.imageUrl" alt="轮播图预览" />
              <span class="banner-preview__mask">{{ uploading ? '上传中…' : '点击替换' }}</span>
            </div>
            <div v-else class="banner-uploader">
              <span class="banner-uploader__plus">+</span>
              <span class="banner-uploader__text">{{ uploading ? '上传中…' : '上传图片' }}</span>
              <span class="banner-uploader__tip">建议 750×350，单张不超过 5MB</span>
            </div>
          </ElUpload>

          <div v-if="form.imageUrl" class="banner-actions">
            <span class="banner-actions__url">{{ form.imageUrl }}</span>
            <ElButton link type="danger" :disabled="uploading" @click="form.imageUrl = ''">
              移除
            </ElButton>
          </div>
        </div>
      </ElFormItem>
      <ElFormItem label="跳转类型">
        <ElRadioGroup v-model="form.linkType">
          <ElRadio value="none">不跳转</ElRadio>
          <ElRadio value="page">站内页</ElRadio>
          <ElRadio value="url">外部链接</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
      <ElFormItem v-if="form.linkType !== 'none'" label="跳转地址" prop="linkUrl">
        <ElInput
          v-model="form.linkUrl"
          maxlength="255"
          placeholder="站内页填路径，外链填完整 URL"
        />
      </ElFormItem>
      <ElFormItem label="排序">
        <ElInputNumber v-model="form.sort" :min="0" />
        <span class="ml-2 text-xs text-g-500">数字小的靠前</span>
      </ElFormItem>
      <ElFormItem label="状态">
        <ElSwitch
          v-model="form.status"
          :active-value="1"
          :inactive-value="0"
          active-text="启用"
          inactive-text="停用"
        />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">保存</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import type { FormInstance, FormRules, UploadRequestOptions } from 'element-plus'
  import { fetchUploadFile } from '@/api/infra/file'
  import {
    fetchCreatePrintBanner,
    fetchGetPrintBanner,
    fetchUpdatePrintBanner
  } from '@/api/print/banner'
  import { fetchGetPrintShopList } from '@/api/print/shop'

  defineOptions({ name: 'PrintBannerDialog' })

  interface Props {
    visible: boolean
    bannerId: string | null
  }
  interface Emits {
    (e: 'update:visible', value: boolean): void
    (e: 'success'): void
  }

  const props = defineProps<Props>()
  const emit = defineEmits<Emits>()

  const dialogVisible = computed({
    get: () => props.visible,
    set: (value) => emit('update:visible', value)
  })

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const shops = ref<Api.Print.ShopItem[]>([])

  const form = reactive<Api.Print.BannerSaveParams>({
    printShopId: '0',
    title: '',
    imageUrl: '',
    linkType: 'none',
    linkUrl: '',
    sort: 0,
    status: 1
  })

  const rules: FormRules = {
    imageUrl: [{ required: true, message: '请上传轮播图片', trigger: 'change' }],
    linkUrl: [{ required: true, message: '请填写跳转地址', trigger: 'blur' }]
  }

  /** 上传中状态：禁用重复点击，避免并发上传覆盖 */
  const uploading = ref(false)

  /**
   * 上传前校验：只接受图片，单张不超过 5MB
   * @param rawFile 浏览器 File 对象
   */
  const beforeUpload = (rawFile: File): boolean => {
    if (!rawFile.type.startsWith('image/')) {
      ElMessage.error('只能上传图片文件')
      return false
    }
    if (rawFile.size > 5 * 1024 * 1024) {
      ElMessage.error('图片大小不能超过 5MB')
      return false
    }
    return true
  }

  /**
   * 自定义上传：走基础设施文件接口，成功后把返回的 url 回填到表单
   * @param options ElUpload 的请求参数，file 为浏览器 File
   */
  const handleUpload = async (options: UploadRequestOptions): Promise<void> => {
    uploading.value = true
    try {
      const uploaded = await fetchUploadFile(options.file)
      form.imageUrl = uploaded.url
      formRef.value?.clearValidate('imageUrl')
      ElMessage.success('上传成功')
    } catch {
      // 错误提示已由请求层统一弹出
    } finally {
      uploading.value = false
    }
  }

  watch(
    () => props.visible,
    async (visible) => {
      if (!visible) return

      Object.assign(form, {
        printShopId: '0',
        title: '',
        imageUrl: '',
        linkType: 'none',
        linkUrl: '',
        sort: 0,
        status: 1
      })

      if (shops.value.length === 0) {
        try {
          const res = await fetchGetPrintShopList({ pageNo: 1, pageSize: 200 })
          shops.value = res.list
        } catch {
          shops.value = []
        }
      }

      if (props.bannerId) {
        try {
          const detail = await fetchGetPrintBanner(props.bannerId)
          Object.assign(form, {
            printShopId: detail.printShopId,
            title: detail.title,
            imageUrl: detail.imageUrl,
            linkType: detail.linkType || 'none',
            linkUrl: detail.linkUrl,
            sort: detail.sort,
            status: detail.status
          })
        } catch {
          dialogVisible.value = false
          return
        }
      }

      nextTick(() => formRef.value?.clearValidate())
    }
  )

  const handleSubmit = async (): Promise<void> => {
    if (!formRef.value) return

    const valid = await formRef.value.validate().catch(() => false)
    if (!valid) return

    submitting.value = true
    try {
      const payload: Api.Print.BannerSaveParams = { ...form }
      if (props.bannerId) {
        await fetchUpdatePrintBanner(props.bannerId, payload)
      } else {
        await fetchCreatePrintBanner(payload)
      }
      ElMessage.success('保存成功')
      dialogVisible.value = false
      emit('success')
    } catch {
      // 错误提示已由请求层统一弹出
    } finally {
      submitting.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .banner-upload {
    width: 100%;

    :deep(.el-upload) {
      width: 100%;
    }
  }

  .banner-uploader {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 100%;
    height: 140px;
    cursor: pointer;
    background: var(--el-fill-color-lighter);
    border: 1px dashed var(--el-border-color);
    border-radius: 8px;
    transition: border-color 0.2s;

    &:hover {
      border-color: var(--el-color-primary);
    }
  }

  .banner-uploader__plus {
    font-size: 26px;
    line-height: 1;
    color: var(--el-text-color-secondary);
  }

  .banner-uploader__text {
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .banner-uploader__tip {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .banner-preview {
    position: relative;
    width: 100%;
    height: 140px;
    overflow: hidden;
    cursor: pointer;
    border-radius: 8px;

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .banner-preview__mask {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: #fff;
    background: rgb(0 0 0 / 45%);
    opacity: 0;
    transition: opacity 0.2s;
  }

  .banner-preview:hover .banner-preview__mask {
    opacity: 1;
  }

  .banner-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
  }

  .banner-actions__url {
    flex: 1;
    overflow: hidden;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
