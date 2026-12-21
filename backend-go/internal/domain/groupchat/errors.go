package groupchat

import "errors"

// ErrPlazaNotFound はユーザーの広場グループが未作成のとき
var ErrPlazaNotFound = errors.New("plaza not found")

// ErrPlazaMemberNotFound は広場に指定メンバーが存在しないとき（他ユーザーの広場メンバー指定を含む）
var ErrPlazaMemberNotFound = errors.New("plaza member not found")

// ErrPlazaRequiresPlazaStream は広場に通常グループのメンション送信 API が使われたとき
var ErrPlazaRequiresPlazaStream = errors.New("plaza messages must be sent via POST /api/v1/plaza/messages/stream")
