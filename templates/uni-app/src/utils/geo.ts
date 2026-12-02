/** 地球平均半径（米） */
const EARTH_RADIUS = 6371000

/**
 * 计算两点间球面距离（米），Haversine 公式
 * 纬度 / 经度都按十进制度传，结果误差在米级，够门店排序使用
 * @param lat1 起点纬度
 * @param lng1 起点经度
 * @param lat2 终点纬度
 * @param lng2 终点经度
 */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180

  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2

  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(a)))
}

/**
 * 距离文案：1 公里内按米显示，超过按公里保留一位小数
 * @param meters 距离（米）
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)}m`
  }

  const km = meters / 1000
  return km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km)}km`
}

/**
 * 营业时间文案：JSON 时段转「09:00-21:00」，为空或异常时按全天营业
 * @param raw 后端 businessHours 原值
 */
export function describeBusinessHours(raw?: string | null): string {
  if (!raw) {
    return '全天营业'
  }

  try {
    const slots = JSON.parse(raw) as { start: string, end: string }[]
    if (!Array.isArray(slots) || slots.length === 0) {
      return '全天营业'
    }
    return slots.map(slot => `${slot.start}-${slot.end}`).join(' / ')
  }
  catch {
    return '全天营业'
  }
}

/** 是否为有效经纬度（0,0 视为未设置） */
export function hasCoordinate(latitude?: number, longitude?: number): boolean {
  return !!latitude && !!longitude && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
}
