# Backend rules (Chetan)

Stack: Java 21, Spring Boot (current default from start.spring.io), Maven wrapper.
Dependencies: Spring Web, Validation, Test. No database, no Lombok, no AI SDK.
Call Gemini with Spring's RestClient.
Use the Jackson package that ships with the generated Spring Boot version.

Packages: in.unifiedmobility.{api, planner, data, parse, card, gemini}
- DTOs are records matching docs/API_CONTRACT.md exactly.
- PlannerService is pure: `now` is a parameter. Controller supplies it
  (request value, else clock in Asia/Kolkata).
- Config: GEMINI_API_KEY, GEMINI_MODEL (default gemini-3.8-flash), data.path (default data/corridor.json).
- App must start and work with no API key.
- One @RestControllerAdvice for the error shape.
- Cache Gemini results in memory by input. Timeout 8 s. No retry loops.
