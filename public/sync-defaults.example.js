// 可选：如希望在自己编译的安卓 APK 或本机服务中预置默认云同步参数，
// 可复制本文件为 public/sync-defaults.local.js 并填入你自己的配置（该文件已被 .gitignore 忽略）。
window.WORDBOX_DEFAULT_SYNC = {
  provider: 'none', // 可选 'none' | 'supabase' | 'custom'
  spaceId: '', // 至少 6 位自定义空间口令，手机与电脑保持一致
  supabaseUrl: '', // 例如 https://your-project.supabase.co
  supabaseAnonKey: '', // Supabase Publishable Key 或 Anon Key
  customServerUrl: '', // 如使用 Cloudflare Worker / 自建 server.js
  customToken: '',
};
