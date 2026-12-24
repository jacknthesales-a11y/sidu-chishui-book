/* 部署用：两张图以内嵌 data URI 的方式加载，避免静态托管上的二进制限制。
   本地开发时没有这个文件，js/data/pages.js 会自动退回 assets/ 里的原始 PNG。 */
window.__BOOK_IMAGES__ = window.__BOOK_IMAGES__ || {};
window.__BOOK_IMAGES__.map = 'https://aka.doubaocdn.com/s/ob10RD86Pi';
window.__BOOK_IMAGES__.river = 'https://aka.doubaocdn.com/s/V1ozUXjzVv';
