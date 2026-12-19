# dsh-go-agy-quota

`dsh-Go` 原生插件：在输入框上方状态条（`composer.strip`）显示当前模型和 Antigravity 的 5h / 周剩余额度；点击打开底部详情面板（`panels`，`presentation: "sheet"`），查看 Gemini 与 Claude/GPT 两组额度和重置倒计时，支持手动刷新和复制。

## 安装（在 dsh-Go 终端执行）

```sh
dsh plugin --profile web add /root/.dsh/dsh-go/plugins/dsh-go-agy-quota
```

## 卸载

```sh
dsh plugin --profile web remove dsh-go-agy-quota
```
