# MovieHub 在线影院

[打开在线影院](https://impulseeee.github.io/movie-hub/) · [直接播放《钢铁之泪》](https://impulseeee.github.io/movie-hub/#watch/steel) · [浏览开放馆藏](https://impulseeee.github.io/movie-hub/#library/archive)

MovieHub 是一个可部署在 GitHub Pages 上的静态影视网站。无需注册或配置密钥即可观看精选影片，搜索开放馆藏和剧集资料。

## 观看与搜索

- 首页和片库收录 36 部影片，涵盖华语经典、国际电影、Blender 开放电影和 NASA 纪录影像。可按类型、年份或片长浏览。
- 点击海报即可站内播放。播放器支持原生全屏、拖动进度和复制影片链接。部分片源提供多个清晰度或播放线路。打开分享链接时，浏览器可能要求手动点击播放。
- 按 `/` 聚焦搜索框。输入时仅匹配精选库，提交后查询 Internet Archive、NASA 和 [TVmaze](https://www.tvmaze.com/api)。部分太空主题支持中文检索，国际片名也可以尝试英文原名。
- 12 个平台搜索入口包括腾讯视频、爱奇艺、优酷、芒果 TV、哔哩哔哩、西瓜视频、Netflix、Prime Video、Apple TV、YouTube、豆瓣电影和 JustWatch。点击入口后才会打开相应平台，会员、付费及地区限制由平台决定。
- 收藏和最近 150 部影片的播放记录保存在当前浏览器的 localStorage。清除网站数据会移除这些记录。切换到 Internet Archive 嵌入播放器后，进度由该播放器单独管理。

## 来源与授权

视频由原站直接提供，仓库不保存影片文件。播放窗口中的来源链接可查看原始发布页与相应权利信息。精选海报和横幅为 AI 创意插画，画面以影片为准。部分中文片名为本站译名，字幕与音轨取决于原始版本。

- [Blender](https://video.blender.org/) 及 [Blender Studio](https://studio.blender.org/films/) 提供开放电影。作者、制作团队及授权以各自作品页为准。
- [Internet Archive](https://archive.org/) 在线检索使用馆藏的 CC 许可或公有领域标记。元数据由发布者提供，具体版本和各地授权情况可能不同。
- [NASA Image and Video Library](https://images.nasa.gov/) 提供科学与航天影像，详见 [NASA 媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/)。
- 剧集资料来自 [TVmaze](https://www.tvmaze.com/)，按 [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/) 使用。剧集结果链接至官方网站或资料页。
- 第三方片源可能变更、下线或受网络环境影响。视频无法加载时可选择其他线路，或点击来源链接到发布页查看。

## 本地运行与部署

使用本地 HTTP 服务加载 ES 模块。

```sh
git clone https://github.com/impulseeee/movie-hub.git
cd movie-hub
python3 -m http.server 8080
```

打开 <http://localhost:8080/>。GitHub Pages 使用 `main` 分支根目录直接发布，无需构建命令。

| 文件 | 用途 |
| --- | --- |
| `index.html`、`cinema.css`、`cinema.js` | 页面布局、路由、片库和搜索界面 |
| `catalog.js`、`images/` | 精选片单、片源和插画 |
| `providers.js` | 在线目录查询、视频地址解析、站外搜索 |
| `player.js`、`ui.js` | 播放、分享、续播和收藏 |
| `classic.html`、`app.js`、`style.css` | 经典版和原有收藏、设置 |

## 经典版

[经典版](https://impulseeee.github.io/movie-hub/classic.html) 保留了原有收藏、免费馆藏及可选的 TMDB 排行榜、影片详情和按地区查询观看平台的功能。经典版与新版各自保存收藏。旧的 `#/...` 链接会自动转到经典版。

## 配置 TMDB Key（免费，约 1 分钟）

1. 注册 https://www.themoviedb.org/signup
2. 进入 https://www.themoviedb.org/settings/api 申请 Developer Key
3. 在网站「设置」页粘贴「API 密钥」或「API 读取访问令牌」→ 保存

## 国内网络无法访问 TMDB？部署一个代理（Cloudflare Worker）

在 Cloudflare 控制台 → Workers → 新建，粘贴以下代码并部署：

```js
export default {
  async fetch(req) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Accept, Content-Type',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const u = new URL(req.url);
    const host = u.pathname.startsWith('/t/p/') ? 'https://image.tmdb.org' : 'https://api.themoviedb.org';
    const r = await fetch(host + u.pathname + u.search, {
      headers: { Authorization: req.headers.get('Authorization') || '', Accept: 'application/json' },
      cf: { cacheTtl: 3600, cacheEverything: true },
    });
    const res = new Response(r.body, r);
    Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  },
};
```

然后在网站「设置」里填：
- TMDB API 地址：`https://你的worker域名/3`
- TMDB 图片地址：`https://你的worker域名/t/p`

> `*.workers.dev` 在部分地区也可能访问不了，可以绑定一个自己的域名。

This product uses the TMDB API but is not endorsed or certified by TMDB.
