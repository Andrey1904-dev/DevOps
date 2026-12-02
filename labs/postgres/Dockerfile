FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-16 postgresql-client-16 python3 && rm -rf /var/lib/apt/lists/*
ENV PATH=/usr/lib/postgresql/16/bin:$PATH PGHOST=/workspace PGUSER=learner PGDATABASE=academy
COPY --chmod=0555 python-check.py exam-check.sh /opt/academy/
COPY --chmod=0555 start.sh reset.sh ready.sh check.sh /opt/academy/
USER 1000:1000
WORKDIR /workspace
CMD ["/opt/academy/start.sh"]
