FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b
RUN apt-get update && apt-get install -y --no-install-recommends python3 nginx curl nano busybox-static ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --chmod=0444 publish-release.py /opt/academy/publish-release.py
COPY --chmod=0444 registry-roundtrip.py /opt/academy/registry-roundtrip.py
COPY --chmod=0555 lab-start.sh /opt/academy/lab-start.sh
COPY --chmod=0444 app.py nginx.conf /opt/academy/
RUN chmod 0555 /opt/academy
USER 1000:1000
CMD ["python3","/opt/academy/app.py"]
