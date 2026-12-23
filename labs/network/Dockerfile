FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends curl procps iproute2 python3 ca-certificates openssl dnsmasq-base dnsutils && rm -rf /var/lib/apt/lists/*
COPY --chmod=0555 api-check.py /opt/academy/
COPY --chmod=0555 start.sh reset.sh ready.sh deliver.sh check.sh service.py secure-start.sh secure-service.py secure-check.sh /opt/academy/
USER 1000:1000
WORKDIR /workspace
CMD ["/opt/academy/start.sh"]
