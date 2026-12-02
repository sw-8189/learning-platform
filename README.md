# 智慧学习平台 · Smart Learning Platform

一个集课程浏览、个性化推荐、学习打卡和社区交流于一体的在线学习平台。学习者可以加入课程、查看学习统计、参与讨论并发送站内私信。管理员可在后台维护用户和课程、查看运营统计并发布公告。

[界面预览](#界面预览) · [本地运行](#本地运行) · [项目结构](#项目结构) · [系统使用说明书](系统使用说明书.md)

## 界面预览

| 课程列表 | 课程详情 |
| --- | --- |
| ![课程列表与筛选](docs/screenshots/img_6.png) | ![课程详情](docs/screenshots/img_7.png) |
| **社区讨论** | **管理后台** |
| ![社区帖子列表](docs/screenshots/img_10.png) | ![管理员后台首页](docs/screenshots/img_13.png) |

[查看全部 26 张截图](docs/screenshots/) · [查看各功能的操作步骤](系统使用说明书.md)

## 功能概览

| 模块 | 主要功能 |
| --- | --- |
| 账号与个人资料 | 邮箱验证码注册与密码找回、用户名或手机号登录、个人资料与头像管理 |
| 课程与学习 | 课程搜索、分类筛选、课程大纲、加入或退出课程、按学习偏好推荐课程 |
| 学习记录 | 学习路径页面、每日打卡、个人学习统计 |
| 社区与消息 | 发布帖子和附件、评论、点赞、收藏、关注、站内私信与通知 |
| 管理后台 | 搜索与冻结用户、维护课程、查看统计、发布公告 |

## 技术栈

- **前端**使用 HTML、CSS 和原生 JavaScript，由 Spring Boot 提供静态页面。
- **后端**使用 Java 17 和 Spring Boot 3.5.8，构建工具为 Maven Wrapper。
- **数据层**使用 MyBatis 3.0.5 和 MySQL 8.0+。

## 本地运行

准备 JDK 17 和一个独立的本地 MySQL 8.0+ 测试实例。Maven Wrapper 首次运行会下载 Maven 和项目依赖。

> [!WARNING]
> 应用每次启动都会尝试执行初始化脚本。脚本包含 `DROP TABLE IF EXISTS`，会重建用户、课程、社区等表。请使用可清空的本地测试库，避免连接存有业务数据的实例。

### 1. 获取代码

```bash
git clone https://github.com/sw-8189/learning-platform.git
cd learning-platform
```

### 2. 初始化数据库

默认连接 `localhost:3306`，库名为 `learning_platform`。从项目根目录打开 MySQL 客户端，执行下方命令创建表并导入演示数据。

```sql
SOURCE src/main/resources/sql/schema-learning-platform.sql;
```

### 3. 配置并启动应用

将以下账号和密码占位符替换为本地 MySQL 实例的实际配置。

**Windows PowerShell**

```powershell
$env:DB_USERNAME = 'your_mysql_user'
$env:DB_PASSWORD = 'your_mysql_password'
.\mvnw.cmd spring-boot:run
```

**macOS 或 Linux**

```bash
export DB_USERNAME='your_mysql_user'
export DB_PASSWORD='your_mysql_password'
sh mvnw spring-boot:run
```

需要修改连接地址或应用端口时，设置 `DB_HOST`、`DB_PORT` 或 `SERVER_PORT`。邮箱验证码使用 QQ 邮箱 SMTP，请通过环境变量 `MAIL_USER` 和 `MAIL_PASSWORD` 提供自己的邮箱地址和 SMTP 授权码。需要注册管理员时，可配置 `ADMIN_INVITE_CODE`。

### 4. 打开平台

- [平台首页](http://localhost:8080/)
- [学习路径](http://localhost:8080/learning-path.html)
- [管理后台](http://localhost:8080/admin.html)，需要管理员账号

## 测试

在项目根目录执行 `sh mvnw test`，Windows 使用 `.\mvnw.cmd test`。测试包含应用上下文加载，运行前按上节配置独立的本地测试数据库。更多测试说明见 [测试文档](src/test/README.md)。

## 项目结构

```text
.
├── docs/screenshots/                          # README 与说明书的演示截图
├── src/main/java/com/nchu/learningplatform/    # 控制器、服务与数据访问
├── src/main/resources/
│   ├── application.yml                       # 应用与数据库配置
│   ├── mapper/                               # MyBatis SQL 映射
│   ├── sql/                                  # 表结构与演示数据
│   └── static/                               # 网页、脚本和运行时静态资源
├── src/test/                                 # 测试代码与说明
├── uploads/                                  # 本地上传目录
└── 系统使用说明书.md                         # 功能介绍与详细操作
```

完整操作流程与功能说明见 [Markdown 说明书](系统使用说明书.md) 或 [PDF 说明书](系统使用说明书.pdf)。
