FROM python:3.15-slim
WORKDIR /app
RUN useradd --create-home --uid 10001 appuser
COPY apps/ai/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=appuser:appuser apps/ai/app ./app
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
