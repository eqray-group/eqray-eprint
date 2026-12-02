package config

import (
	"eqray-eprint/app/facades"
)

func init() {
	config := facades.Config()
	config.Add("cors", map[string]any{
		// Cross-Origin Resource Sharing (CORS) Configuration
		//
		// Here you may configure your settings for cross-origin resource sharing
		// or "CORS". This determines what cross-origin operations may execute
		// in web browsers. You are free to adjust these settings as needed.
		//
		// To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
		//
		// paths 必须是通配（"*"）：框架里空数组表示「不需要处理跨域」，
		// 中间件会直接放行，浏览器侧就会报 CORS 错误。
		"paths":           []string{"*"},
		"allowed_methods": []string{"*"},
		// 允许全部来源；配合 supports_credentials=false，
		// 浏览器才能接受 Access-Control-Allow-Origin: *（前端用 Bearer 令牌，不依赖 Cookie）
		"allowed_origins":      []string{"*"},
		"allowed_headers":      []string{"*"},
		"exposed_headers":      []string{},
		"max_age":              3600,
		"supports_credentials": false,
	})
}
