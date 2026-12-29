12A7 – Article-specific page loader caption patch

This patch updates the loading caption on baiviet.html to show “ĐANG TẢI BÀI VIẾT”.
It also updates the shared page-loader.js so same-site navigation changes the caption
according to the destination page (baiviet.html => article caption; other pages => page caption).

Files are included for both the repository root and public/ mirror:
- baiviet.html
- public/baiviet.html
- assets/page-loader.js
- public/assets/page-loader.js

Apply by replacing these four files in the corresponding locations in the existing project.
Do not replace unrelated files. Then commit/push and deploy the Static Site.
