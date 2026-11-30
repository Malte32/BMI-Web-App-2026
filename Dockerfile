FROM node:22-alpine AS styles
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY src ./src
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY src /usr/share/nginx/html/src
COPY public /usr/share/nginx/html/public
COPY --from=styles /build/public/css/styles.min.css /usr/share/nginx/html/public/css/styles.min.css
COPY docker/app-settings.js /usr/share/nginx/html/src/shared/app-settings.js
EXPOSE 80
