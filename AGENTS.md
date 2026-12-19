# 仓库协作规则

## 提交规范

每完成一项任务，立即单独提交该项任务的改动。一次请求包含多项任务时，逐项完成、逐项提交。每次提交只包含当前任务相关的改动。

默认使用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/v1.0.0/) 格式。提交标题写作 `<type>(<scope>): <description>`，其中 `(<scope>)` 可省略。

示例：`fix(hexcells): anchor zoom to cursor`

## 旧版本兼容

仅当用户明确要求兼容旧版本时，才在指定范围内实现兼容。否则只按当前版本实现，不为旧版本添加任何特殊处理，包括兼容分支、回退逻辑、旧接口别名或旧数据迁移代码。
