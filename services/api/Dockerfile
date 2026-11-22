FROM maven:3.9-eclipse-temurin-21@sha256:99e61abcff91a9b1333463bd8451fb18495d6eba9250ac66a338b518f8278320 AS build
WORKDIR /build
COPY pom.xml ./
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -DskipTests package
FROM eclipse-temurin:21-jre@sha256:d77e090ae1f6970c047b443c6f0a6c1358b0426d44432bb5a7753408cd43de0d
WORKDIR /app
COPY --from=build /build/target/portfolio-api-0.1.0.jar /app/app.jar
RUN useradd --system --uid 10001 app && mkdir -p /data/media && chown -R app:app /data
USER 10001
ENTRYPOINT ["java","-jar","/app/app.jar"]
