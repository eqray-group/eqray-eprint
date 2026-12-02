package migrations

import (
	"strconv"
	"time"

	"eqray-eprint/app/facades"
	"eqray-eprint/app/modules/system/model"
)

// M20261028000002RemovePrintCreateMenus 删除「设备新增 / 打印机新增」按钮权限点。
// 设备与打印机只由客户端登记 / 上报，后台已移除新增接口，
// 权限点留着会让运营误以为可以手工加设备或打印机。
type M20261028000002RemovePrintCreateMenus struct{}

// Signature 返回迁移唯一标识，必须与文件名（去掉 .go）一致。
func (r *M20261028000002RemovePrintCreateMenus) Signature() string {
	return "20261028000002_remove_print_create_menus"
}

// Up 物理删除这两个权限点及其角色授权；菜单表不存在时直接跳过。
// 无参数；先删角色关联再删菜单，避免留下孤儿授权；清一次 RBAC 版本让权限立即生效。
func (r *M20261028000002RemovePrintCreateMenus) Up() error {
	if !facades.Schema().HasTable("system_menu") {
		return nil
	}

	menus := make([]model.SystemMenuModel, 0)
	if err := facades.DB().Table("system_menu").
		Select("id").
		WhereIn("permission", []any{"print:device:create", "print:printer:create"}).
		WhereNull("deleted_at").
		Get(&menus); err != nil {
		return err
	}
	if len(menus) == 0 {
		return nil
	}

	ids := make([]any, 0, len(menus))
	for _, menu := range menus {
		ids = append(ids, menu.ID)
	}

	if facades.Schema().HasTable("system_role_menu") {
		if _, err := facades.DB().Table("system_role_menu").WhereIn("menu_id", ids).Delete(); err != nil {
			return err
		}
	}

	if _, err := facades.DB().Table("system_menu").WhereIn("id", ids).Delete(); err != nil {
		return err
	}

	_ = facades.Cache().Put("rbac:version", strconv.FormatInt(time.Now().UnixNano(), 10), 30*time.Minute)

	return nil
}

// Down 不恢复：这两条权限点已没有对应接口，重建出来只会再次误导用户。
func (r *M20261028000002RemovePrintCreateMenus) Down() error {
	return nil
}
