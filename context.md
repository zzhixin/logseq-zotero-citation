## 项目目标
创建一个类似于[logseq-zoterolocal-plugin](https://github.com/benjypng/logseq-zoterolocal-plugin)的插件. 直接检索本地zotero目录, 提高检索效率.

该插件针对logseq-md 0.10.15版本开发.

### 核心功能
- 引用文献
    - logseq编辑器中输入命令 `/create item page`, 自动弹出悬浮输入框, 光标自动聚焦到该输入框, 在其中输入可根据本地的zotero库搜索item, 输入框下随着输入自动出现候选项(不需要enter自动出现候选), 可以使用方向键选择. 搜索默认优先匹配citationkey, 其次是item名称.
    - `/create item page` 按下 enter 选择 item 后, logseq 编辑区输入 `[[@<citationKey>]]`, 并按完整模板创建文献笔记页面.
    - `/cite item page` 和 `/create item page` 行为完全一致.
    - logseq编辑器中输入命令 `/cite item`, 使用同样的搜索框和候选框, 选择 item 后编辑区输入 `[@<citationKey>](<zotero-item-link>)`.
    - 已删除右键/Alt-click 打开 Zotero 或 PDF 的相关代码, 不再尝试通过插件事件直接跳转外部 app.
- 自动创建文献笔记页面
    - 每次通过 `/create item page` 或 `/cite item page` 插入一个文献引用, 如果该文献是第一次被引用, 会自动创建一个页面`[[@<citationKey>]]`.
    - 如果用户手动输入`[[@<citationKey>]]`, 插件会自动检测该 citation key 是否精确命中 Zotero 库中的 item. 如果命中且对应 `@<citationKey>` 页面尚未创建, 自动按同一模板创建页面.
    - 页面主体信息放在一个统一 block 中, 默认字段为 title, author, date, links:
        - `title:: <title>`
        - `author:: <author>`
        - `date:: <date>`
        - `Link:: [zotero](<zotero-link>), [pdf](<primary-pdf-link>)`
    - 页面会额外添加一个真正的 `[[Attachments]]` 父 block, 该 item 下每个 PDF 都作为它的子 block:
        - `[[Attachments]]`
            - `[pdf1](<pdf1-link>)`
            - `[pdf2](<pdf2-link>)`
    - 其中zotero link 和pdf link是zotero的deep link, 以`zotero://`开头.
- 主 PDF 选择逻辑
    - 如果只有一个 PDF, `Link:: [pdf](...)` 指向它.
    - 如果有多个 PDF, 先按配置的排除词过滤附件 title, filename, path, note, tags, extra 等字段.
    - 默认排除词为 `supplement`, `suppluementary`, `appendix`, `solutions`, 不区分大小写.
    - 过滤后取剩余 PDF 中 Zotero 默认排序的第一项; 如果全部被过滤, 回退到原始第一个 PDF.
### 可配置项
- 本地zotero存储目录
- 配置笔记页面内容, 使用勾选框, 可选择zotero条目下的多个性质, 比如Title, Date等.
- 配置笔记页面字段顺序. links 是插件生成字段, 不是 Zotero 原生字段.
- 配置主 PDF 排除词, 用于从多个 PDF 中选择 `Link:: [pdf](...)` 的对象, 默认包含 supplement, suppluementary, appendix, solutions, 不区分大小写.

## 正在进行
- 已完成首版 Logseq Markdown 插件骨架与核心功能实现；正在实机联调 Zotero 字段配置、PDF 附件层级、光标附近浮层定位和手动输入引用后的自动建页。

## 已完成
- 创建 TypeScript/Vite 插件项目，包含 `package.json`、Logseq 插件元数据、图标和构建配置。
- 实现 `/create item page` slash command：打开悬浮输入框，自动聚焦，输入时自动搜索候选项，支持方向键选择和 Enter 插入完整文献引用。
- 实现 `/cite item page` slash command：和 `/create item page` 行为完全一致.
- 实现 `/cite item` slash command：复用同一搜索框和候选框, 选择后插入 `[@<citationKey>](<zotero-item-link>)`.
- 实现本地 Zotero API 检索，默认连接 `http://127.0.0.1:23119/api/users/0/items`，优先按 citation key 匹配排序，其次匹配标题和作者。
- 插入引用格式为 `[[@<citationKey>]]`。
- 首次引用时自动创建 `@<citationKey>` 页面，并写入 Title、Author、Date、Zotero link、PDF link。
- PDF links 通过 Zotero 子附件查询生成 `zotero://open-pdf/library/items/<attachmentKey>`。
- `npm run typecheck` 和 `npm run build` 已通过。
- 修复构建产物兼容性：Vite 资源路径改为相对路径，`dist/` 会生成独立 `package.json` 并复制图标，可直接作为 unpacked plugin 加载。
- 添加 Zotero 配置项：本地 Zotero 存储目录、库类型 personal/group、群组库 ID，并保留高级 API library path 兼容项。
- 添加文献笔记页面内容配置项：启动时读取 Zotero `/api/schema` 生成原生字段勾选项，并额外提供插件生成字段 `links`。
- 文献笔记页面字段会写入一个统一块中；`links` 字段输出 `Link:: [zotero](<zotero-link>), [pdf](<pdf-link>)`。
- 主 PDF 链接选择逻辑：多个 PDF 时按配置的排除词过滤 supplement/suppluementary/appendix/solutions 等附件名或字段，使用剩余 PDF 中默认排序第一项；若过滤后为空则回退到第一个 PDF。
- 文献笔记页面会额外添加真正的 `[[Attachments]]` 父 block，并把该 item 下所有 PDF 分别作为子 block，显示名称优先采用附件文件名。
- 添加文献笔记字段顺序配置，支持按行或逗号填写字段顺序。
- 设置项已统一为英文，并尽量使用 Zotero schema 中的字段名和 creator type 名称。
- Zotero 搜索框改为小型插件窗口：优先根据当前编辑块 DOM 位置定位，失败时使用 Logseq cursor API，避免全屏遮罩和左上角回退。
- Zotero 搜索弹窗尺寸改为根据当前 Logseq 页面/编辑块宽度和光标上下可用空间动态计算；字体和颜色改为跟随 Logseq 主题变量，适配深色模式。
- 已放弃并删除 Alt-click/右键打开 Zotero/PDF 的实现代码。
- 添加手动输入 `[[@<citationKey>]]` 后自动检测 Zotero item 并创建文献笔记页面的能力。

## 待完成
- 在 Logseq 桌面端加载 unpacked plugin，连接正在运行的 Zotero 实机测试。
- 如需 Better BibTeX 专用 citation key，可根据本机数据格式补充 BBT JSON-RPC 或 translator 查询。
