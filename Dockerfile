# syntax=docker/dockerfile:1
FROM maven:3.9-eclipse-temurin-21 AS java-build
WORKDIR /build
COPY pom.xml ./
COPY services/discovery/pom.xml services/discovery/
COPY services/gateway/pom.xml services/gateway/
COPY services/portfolio/pom.xml services/portfolio/
COPY services/website/pom.xml services/website/
COPY services/portfolio/src/main/ services/portfolio/src/main/
COPY services/website/src/main/ services/website/src/main/
RUN mvn -B -ntp -Ppostgres -pl services/portfolio,services/website -DskipTests package

FROM eclipse-temurin:21-jre AS java-runtime
WORKDIR /app
ENV SPRING_PROFILES_ACTIVE=cloud
USER 10001:10001
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=60", "-XX:TieredStopAtLevel=1", "-jar", "/app/app.jar"]

FROM java-runtime AS portfolio
COPY --from=java-build /build/services/portfolio/target/portfolio-service-*.jar /app/app.jar

FROM java-runtime AS website
COPY --from=java-build /build/services/website/target/website-service-*.jar /app/app.jar

FROM node:24-bookworm-slim AS preview
WORKDIR /app
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/playwright GALLERY_CLOUD=1 NODE_ENV=production
COPY package.json package-lock.json ./
COPY services/preview/package.json services/preview/
COPY --from=java-runtime /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources \
    && printf 'Acquire::https::Timeout "15";\nAcquire::Retries "2";\n' > /etc/apt/apt.conf.d/80-network-timeout \
    && npm ci --workspace services/preview --omit=dev --ignore-scripts --no-audit --no-fund \
    && ./node_modules/.bin/playwright install --with-deps --only-shell chromium \
    && rm -rf /var/lib/apt/lists/* /root/.npm
COPY services/ports.mjs services/register.mjs services/
COPY services/preview/*.mjs services/preview/
USER node
CMD ["node", "services/preview/server.mjs"]
