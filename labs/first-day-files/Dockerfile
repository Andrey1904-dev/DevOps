FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b
RUN apt-get update && apt-get install -y --no-install-recommends git python3 procps && rm -rf /var/lib/apt/lists/*
COPY --chmod=0555 python-check.py /opt/academy/
COPY --chmod=0555 seed/ /opt/academy/seed/
COPY --chmod=0555 exam/ /opt/academy/exam/
COPY --chmod=0444 order.txt /opt/academy/order.txt
COPY --chmod=0444 expected-status.txt /opt/academy/expected-status.txt
COPY --chmod=0555 git-check.sh bash-check.sh check.sh boss.sh sysadmin-setup.sh sysadmin-check.sh exam-setup.sh exam-check.sh nexus-worker.sh export-job.sh process-check.sh log-check.sh identity.sh access.sh reset.sh start.sh ready.sh /opt/academy/
USER 1000:1000
WORKDIR /workspace
CMD ["/opt/academy/start.sh"]
