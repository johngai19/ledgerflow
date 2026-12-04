# Build the static export, then serve it with nginx.
# BUILD_ID is passed by CI (the image tag) and written to out/build-id.txt
# so a deployed version flip is observable from the public internet.
FROM node:20-alpine AS build
ARG BUILD_ID=dev-unset
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build
RUN echo "$BUILD_ID" > /app/out/build-id.txt

FROM nginx:alpine
COPY --from=build /app/out /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
