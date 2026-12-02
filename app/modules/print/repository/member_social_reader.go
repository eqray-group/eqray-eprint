package repository

import (
	"context"

	"eqray-eprint/app/facades"
	"eqray-eprint/app/modules/base/types"
)

const (
	memberSocialBindingTable = "member_social_binding"
	memberSocialUserTable    = "member_social_user"
)

// 微信渠道类型，优先小程序（与支付渠道场景对齐）。
const (
	socialTypeWechatMini = "wechat_mini"
	socialTypeWechatMp   = "wechat_mp"
)

// MemberSocialReader 只读会员第三方账号，供支付时补全微信 openid。
// 只读表、不依赖 member 模块的 Service，避免跨模块循环依赖。
type MemberSocialReader struct{}

// NewMemberSocialReader 构造会员社交账号只读仓储。
func NewMemberSocialReader() *MemberSocialReader {
	return &MemberSocialReader{}
}

// WechatOpenID 返回会员绑定的微信 openid：优先小程序，其次公众号；
// 未绑定时返回空串（调用方按渠道自行报错），查询异常原样返回。
func (r *MemberSocialReader) WechatOpenID(ctx context.Context, memberID types.ID) (string, error) {
	if memberID <= 0 {
		return "", nil
	}

	bindings := make([]struct {
		SocialUserID types.ID `db:"social_user_id"`
	}, 0)
	if err := facades.DB().WithContext(ctx).Table(memberSocialBindingTable).
		Select("social_user_id").
		Where("user_id", memberID).
		WhereNull("deleted_at").
		OrderByDesc("id").
		Get(&bindings); err != nil {
		return "", err
	}
	if len(bindings) == 0 {
		return "", nil
	}

	ids := make([]any, 0, len(bindings))
	for _, binding := range bindings {
		ids = append(ids, binding.SocialUserID)
	}

	users := make([]struct {
		Type   string `db:"type"`
		OpenID string `db:"openid"`
	}, 0)
	if err := facades.DB().WithContext(ctx).Table(memberSocialUserTable).
		Select("type", "openid").
		WhereIn("id", ids).
		WhereNull("deleted_at").
		Get(&users); err != nil {
		return "", err
	}

	fallback := ""
	for _, user := range users {
		if user.OpenID == "" {
			continue
		}
		if user.Type == socialTypeWechatMini {
			return user.OpenID, nil
		}
		if user.Type == socialTypeWechatMp && fallback == "" {
			fallback = user.OpenID
		}
	}

	return fallback, nil
}
