# 阶段 3 至 5：助教、学习画像和课程推荐

代码交付，尚未进行构建、模型联调或实验。以下为预期行为。数据库变更仅为两个建库脚本增加六张表。运行前按阶段 0 备份，在独立副本升级。使用原有 Authorization 会话，所有用户身份均由服务端解析。

## 课堂助教

- 原“查找讲义”继续只检索。助教模式 POST /api/courses/{courseId}/chapters/{chapterId}/questions，输入 question、allowCloud，返回 requestId、status、answer 和 citations。授权联动的范围是助教提问，不包括普通检索。
- 默认 app.tutor.enabled=false。未填写端点、模型和凭据。未来需要管理员明确启用，配置 app.tutor.endpoint（完整 HTTPS 聊天补全地址）、app.tutor.model、app.tutor.api-key（外部密钥注入，不写入仓库）。请求体含 model、messages、temperature 和 max_tokens，读取 choices[0].message.content。具体供应商是否兼容须再核实。
- 只有用户本次勾选且检索有依据才允许云端调用；仅提交本次问题、编号和最多三条原文，不带用户或画像。超长片段不发送。默认超时 20 秒，最多并发 3 次，无自动重试。编号校验只检查范围，不能证明语义正确。
- ANSWERED 为模型回答。LOCAL_ONLY 是本地原文；UNAVAILABLE 是生成失败时的本地降级；UNCOVERED 是无依据；本地检索自身不可用则返回 503。引用打开复用阶段 2 鉴权。PUT /api/tutor/requests/{id}/feedback 的 helpful 布尔值只允许本人更新已回答的问题。
- tutor_request 不保存原始问题、模型答案或完整讲义。记录片段 ID 和版本、模型标识、检索版本、状态、耗时及评价。业务库不存云端密钥。

## 画像和授权

个人中心 GET /api/users/me/learning-profile。PUT /api/users/me/topic-consent 的 enabled 默认关闭，仅对之后的新提问生效。开启后使用本地课程词表，未知或超过三个方向不提取。关闭时保留主题但不读取，不提取新主题；重新开启可使用原有主题。DELETE /api/users/me/question-topics 删除主题，保留开关、注册偏好和学习进度。两种变更都递增授权版本并删除已有排序批次。延迟请求检查原授权版本，不从旧对话回填。

learning_event 记录详情浏览、课堂开始、有效学习秒数、完成/撤销、选退课和推荐反馈。时间采用数据库 UTC。进度的 eventKey 在失败重试时复用。行为按课程和日期聚合，学习时长最多每日每课 4 分，600 秒为 1 分；其他同类行为每日封顶一次。提问按主题每天最多 2 分。权重乘以 2^(-距今天数/半衰期)，app.profile.half-life-days 初值 14。画像反映兴趣信号，不判定掌握程度。

## 为你推荐

GET /api/users/me/recommendations 接受 page、size、可选 batchId。首次计算统一候选并保存四个分数；后续翻页复用 30 分钟内的本人批次，过滤已选、已删和明确不感兴趣的课程。重新进入推荐或刷新时按当前画像创建新批次。app.ranking.enabled=false 时页面回退原 /api/courses/recommended 标签接口。

| 组别 | 分值 |
| --- | --- |
| A 热门 | 过去 30 天新增选课事件中不同学员人数，按最大人数归一化；不把样例累计人数当作历史事件 |
| B 标签 | 复用原标签别名和精确匹配次数，按候选最高次数归一化 |
| C 行为 | B 和近期主题余弦相似度等权平均，缺失信号重分权重，均无则使用 A |
| D 联动 | (C + λ × 授权提问主题余弦相似度) / (1 + λ)，无授权或无匹配时等于 C |

app.ranking.topic-weight 初值 0.35，未调参。相同得分按课程 ID 升序。GET /api/recommendations/{batchId}/comparison 返回当前仍合格候选的四组前五名，数据为同一批次的快照，reason 仅解释 D 组。该接口用于后续开发对照，不应暴露给盲评账号。

POST /api/recommendations/{batchId}/events 只接受批次内 courseId 和 type（impression、click、dismiss），按批次、课程、类型去重。曝光由可见区域达到卡片 40% 触发。历史真实行为与未来模拟数据不得混写。尚未开展算法实验、真人试用或盲评。
