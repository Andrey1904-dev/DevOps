FROM devops-academy-compose:1
COPY app.py /service/app.py
USER 1000:1000
ENV RELEASE=VERSION_VALUE
CMD ["python3", "-B", "/service/app.py"]
