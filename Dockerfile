FROM nginx:alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY index.html style.css playground.js games.js app.js /usr/share/nginx/html/
EXPOSE 3000
