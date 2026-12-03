# App Store 截图（2026-12-03）

做好的图在仓库 `docs/app-store-screenshots/`。界面改了要重截时：

1. 在 `apps/mobile` 起开发服务器（假账号服务、会员、整篇断语、逐月长稿，都只在本机）：

   ```bash
   node ../../scripts/apply-monthly-readings.mjs --out /tmp/ov
   VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_ANON_KEY=fake WENGUA_DEV_ALMANAC=member WENGUA_DEV_READINGS=full WENGUA_DEV_OVERLAY=/tmp/ov npx vite --host 127.0.0.1 --port 5190
   ```

2. 另开一个终端，在一个空目录里运行：

   ```bash
   node <仓库>/apps/mobile/scripts/store-screenshots/capture.cjs   # 原始画面 raw-*.png（1320 × 2868）
   node <仓库>/apps/mobile/scripts/store-screenshots/compose.cjs   # 加说明文字：store-zh/、store-en/
   ```

时钟固定在 2026-12-04 09:30（美东），起「求职录用」得火天大有初爻（能过）；改日期要另找一个结论好看的时刻。
`mock.cjs` 假装登录成功；`lib.cjs` 设 iPhone 尺寸、固定时钟、隐去 App 里没有的「网站首页」链接。
