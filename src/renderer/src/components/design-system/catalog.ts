/**
 * [INPUT]: @cloudflare/kumo 真实导出、变体与默认值。
 * [OUTPUT]: 设计系统目录、文档元数据、属性表与用法规范。
 * [POS]: 展示页的可检索索引；全部映射至 @cloudflare/kumo 实际组件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export const componentDocs = [
  {
    id: 'button',
    name: 'Button',
    label: '按钮',
    description: '基于 @cloudflare/kumo 的行动按钮，提供统一变体、尺寸与图标形状。',
    source: '@cloudflare/kumo · Button',
    usage: '主要行动使用 primary；次级行动使用 secondary / outline；轻量工具使用 ghost；危险操作使用 destructive。',
    rules: [
      'primary 用于当前视图最主要的行动；outline / secondary 用于次级行动。',
      'ghost 用于导航与工具栏；destructive 只用于不可逆或高风险操作。',
      '图标按钮设置 shape="square" 与 aria-label，加载状态传入 loading。',
    ],
    api: [
      ['variant', 'primary | secondary | outline | ghost | destructive | secondary-destructive', 'secondary', '行动层级'],
      ['size', 'xs | sm | base | lg', 'base', '控件尺度'],
      ['shape', 'base | square | circle', 'base', '按钮形态'],
      ['disabled', 'boolean', 'false', '禁用原生按钮'],
    ],
    code: '<Button variant="outline" size="sm">\n  <Plus size={14} />加入画板\n</Button>',
    avoid: '<button className="bg-blue-500">加入画板</button> // 不绕过 Kumo Button 写裸按钮',
  },
  {
    id: 'input',
    name: 'Input',
    label: '单行输入',
    description: 'Kumo 单行输入框，内置标签、错误态与焦点环。',
    source: '@cloudflare/kumo · Input',
    usage: '名称、搜索和短文本使用 Input；多段说明使用 InputArea。',
    rules: [
      '每个输入必须关联 label 或提供 aria-label，placeholder 不代替标签。',
      '错误态使用 variant="error" 与 aria-invalid。',
      '原生撤销和中文输入法优先，组合输入期间不触发快捷键。',
    ],
    api: [
      ['size', 'xs | sm | base | lg', 'base', '输入高度'],
      ['variant', 'default | error', 'default', '校验状态'],
      ['value / defaultValue', 'string', '—', '受控或初始文本'],
      ['disabled', 'boolean', 'false', '不可操作'],
    ],
    code: '<label htmlFor="asset-name">素材名称</label>\n<Input id="asset-name" placeholder="例如：林间的路" />',
    avoid: '<input className="border px-2" /> // 不手写裸 input',
  },
  {
    id: 'textarea',
    name: 'InputArea',
    label: '多行输入',
    description: 'Kumo 多行文本域，支持自动增高与统一错误态。',
    source: '@cloudflare/kumo · InputArea',
    usage: '多行说明、便签草稿使用 InputArea；短文本使用 Input。',
    rules: [
      '保留原生多行输入、选区和撤销能力。',
      '可开启 autoResize 随内容自动调整行数。',
      '错误与禁用状态沿用 Input 语义。',
    ],
    api: [
      ['rows / minRows', 'number', '—', '初始或最小行数'],
      ['autoResize', 'boolean', 'false', '自动撑开高度'],
      ['variant', 'default | error', 'default', '校验状态'],
      ['disabled', 'boolean', 'false', '禁用状态'],
    ],
    code: '<label htmlFor="note">便签内容</label>\n<InputArea id="note" rows={3} placeholder="记下一点想法…" />',
    avoid: '<Input aria-label="便签内容" /> // 多段内容不使用单行输入',
  },
  {
    id: 'badge',
    name: 'Badge',
    label: '标签',
    description: 'Kumo 语义徽章，轻量描述用途、状态与阶段信息。',
    source: '@cloudflare/kumo · Badge',
    usage: '用途、计数与阶段状态使用 Badge；可点击切换动作使用 Button。',
    rules: [
      'secondary 表达常规元信息；outline 表达轻量边界；error / success 表达状态。',
      '用途“可用”不是版权许可；未知权利必须明确写出。',
      '不依赖单一颜色传达关键信息，始终提供可读文字。',
    ],
    api: [
      ['variant', 'primary | secondary | outline | info | success | warning | error', 'primary', '语义变体'],
      ['appearance', 'filled | dot', 'filled', '填充或圆点形态'],
      ['children', 'ReactNode', '—', '可读的状态文本'],
    ],
    code: '<Badge variant="secondary">参考</Badge>\n<Badge variant="outline">未知权利</Badge>',
    avoid: '<span className="bg-gray-200 px-1">参考</span> // 统一使用 Kumo Badge',
  },
  {
    id: 'tabs',
    name: 'Tabs',
    label: '页签',
    description: '基于 Base UI 的 Kumo 分段与下划线页签，自带滑动指示器。',
    source: '@cloudflare/kumo · Tabs',
    usage: '白板、网格与列表视图切换使用 Tabs；全局模块导航使用侧栏。',
    rules: [
      '开启 activateOnFocus 支持方向键漫游并即时切换。',
      '需要拖放时通过 TabsItem.render 组合原生 button。',
      '页签切换只改变视图，不生成内容撤销记录。',
    ],
    api: [
      ['tabs', 'TabsItem[]', '—', '页签项数组'],
      ['value / selectedValue', 'string', '—', '受控 / 初始选中值'],
      ['variant', 'segmented | underline', 'segmented', '分段 / 下划线'],
      ['size', 'base | sm', 'base', '控件尺寸'],
    ],
    code: '<Tabs\n  variant="segmented"\n  size="sm"\n  tabs={[\n    { value: "grid", label: "网格" },\n    { value: "list", label: "列表" },\n  ]}\n  value={view}\n  onValueChange={setView}\n/>',
    avoid: '<Button>网格</Button><Button>列表</Button> // 不另造平行页签',
  },
  {
    id: 'dropdown-menu',
    name: 'Dropdown Menu',
    label: '菜单',
    description: '基于 Base UI 的 Kumo 下拉菜单，支持分组、危险项与键盘漫游。',
    source: '@cloudflare/kumo · DropdownMenu',
    usage: '更多操作和用途筛选使用 DropdownMenu；短说明使用 Tooltip；复杂表单使用 Dialog。',
    rules: [
      'Trigger 使用 render 组合 Kumo Button，避免嵌套 button。',
      '方向键、Home / End 漫游，Enter 执行，Escape 关闭并返回触发点。',
      '危险操作使用 variant="danger"，禁用项保持可聚焦以便读屏说明。',
    ],
    api: [
      ['DropdownMenu.Trigger.render', 'ReactElement', '—', '组合 Button'],
      ['DropdownMenu.Content.align', 'start | center | end', 'start', '对齐方式'],
      ['DropdownMenu.Item.variant', 'default | danger', 'default', '常规或危险项'],
      ['DropdownMenu.Item.disabled', 'boolean', 'false', '禁用执行'],
    ],
    code: '<DropdownMenu>\n  <DropdownMenu.Trigger render={<Button variant="outline">菜单示例</Button>} />\n  <DropdownMenu.Content>\n    <DropdownMenu.Item onClick={handleAction}>可用操作</DropdownMenu.Item>\n    <DropdownMenu.Item disabled>未接入操作</DropdownMenu.Item>\n  </DropdownMenu.Content>\n</DropdownMenu>',
    avoid: '<DropdownMenu.Trigger><Button>菜单</Button></DropdownMenu.Trigger> // 嵌套按钮',
  },
  {
    id: 'dialog',
    name: 'Dialog',
    label: '对话框',
    description: 'Kumo 模态对话框，提供焦点陷阱、遮罩与语义标题区。',
    source: '@cloudflare/kumo · Dialog',
    usage: '预览、设置和新建/重命名表单使用 Dialog；简单操作使用 DropdownMenu。',
    rules: [
      '必须提供 Dialog.Title 与 Dialog.Description。',
      '嵌套对话框优先消费 Escape 并把焦点返回到发起按钮。',
      '中文输入法组合期间阻止 Escape 误关外层弹窗。',
    ],
    api: [
      ['Dialog.Root.open / onOpenChange', 'boolean / callback', '—', '受控开关'],
      ['Dialog.size', 'sm | base | lg | xl', 'base', '预设宽度'],
      ['Dialog.Trigger.render', 'ReactElement', '—', '触发元素组合'],
      ['Dialog.Close.render', 'ReactElement', '—', '关闭元素组合'],
    ],
    code: '<Dialog.Root>\n  <Dialog.Trigger render={<Button variant="outline">打开对话框</Button>} />\n  <Dialog className="p-6">\n    <Dialog.Title>演示对话框</Dialog.Title>\n    <Dialog.Description>关闭后回到发起按钮。</Dialog.Description>\n  </Dialog>\n</Dialog.Root>',
    avoid: '<div className="fixed inset-0">确定吗？</div> // 不手写裸弹窗',
  },
  {
    id: 'tooltip',
    name: 'Tooltip',
    label: '提示',
    description: 'Kumo 提示气泡，在悬停和键盘聚焦时提供简短说明。',
    source: '@cloudflare/kumo · Tooltip',
    usage: '图标操作的补充说明使用 Tooltip；必要信息放在可见文本。',
    rules: [
      '应用根部包裹 TooltipProvider 统一延迟（350ms）。',
      'IconButton 自动组合 Kumo Tooltip，始终保留 aria-label。',
      '提示不包含按钮、输入或链接。',
    ],
    api: [
      ['TooltipProvider.delay', 'number', '350', '悬停延迟（毫秒）'],
      ['Tooltip.content', 'ReactNode', '—', '提示内容'],
      ['Tooltip.side', 'top | right | bottom | left', 'top', '显示方向'],
      ['Tooltip.render', 'ReactElement', '—', '触发元素'],
    ],
    code: '<IconButton label="搜索素材" icon={Search} />',
    avoid: '<Tooltip content={<Button>确定</Button>} /> // 提示不承载操作',
  },
] as const

export type ComponentId = typeof componentDocs[number]['id']

export const foundationDocs = [
  { id: 'colors', name: 'Colors', label: '颜色', description: 'Kumo 语义色与 light-dark() 双主题' },
  { id: 'typography', name: 'Typography', label: '排版', description: '系统字体、字号与字重' },
  { id: 'spacing', name: 'Spacing', label: '间距与形态', description: 'Tailwind 4px 间距、尺寸与圆角' },
  { id: 'accessibility', name: 'Accessibility', label: '可访问性', description: 'Base UI 焦点、键盘与减少动效' },
] as const

export const patternDocs = [
  { id: 'collection-toolbar', name: 'Collection Toolbar', label: '单行资源工具栏', description: '标题与数量、视图和常用操作合为一行' },
  { id: 'split-view', name: 'Split View', label: '拖放分屏', description: '左右吸附、松手确认与空间不足反馈' },
  { id: 'sidebar-navigation', name: 'Sidebar Navigation', label: '侧栏导航', description: '独立入口、折叠分组与资源条目' },
  { id: 'toolbar', name: 'Toolbar', label: '工具栏', description: '图标工具、分隔与缩放组合' },
  { id: 'search-field', name: 'Search Field', label: '搜索与筛选', description: '输入、清除与用途选择' },
  { id: 'empty-state', name: 'Empty State', label: '空状态', description: '结果、原因与下一步行动' },
] as const

export const docEntries = [...foundationDocs, ...componentDocs, ...patternDocs]
export type DocId = 'overview' | typeof docEntries[number]['id']
export const matchesDoc = (entry: typeof docEntries[number], query: string) =>
  `${entry.name} ${entry.label} ${entry.description}`.toLowerCase().includes(query.trim().toLowerCase())
