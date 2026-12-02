FROM devops-academy-first-day:1
USER root
RUN apt-get update && apt-get install -y --no-install-recommends ansible-core && rm -rf /var/lib/apt/lists/*
COPY --chmod=0555 check.sh /opt/ansible/check.sh
COPY --chmod=0555 site.yml /opt/ansible/site.yml
USER 1000:1000
ENV ANSIBLE_LOCAL_TEMP=/workspace/.ansible/local ANSIBLE_REMOTE_TEMP=/workspace/.ansible/remote ANSIBLE_HOST_KEY_CHECKING=True

ENV TMPDIR=/workspace HOME=/workspace
