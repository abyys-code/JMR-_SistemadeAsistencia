FROM mysql:8.4@sha256:a81d043930e51745522bd5c430961cf8286f0a23f0a9a2a6e0108f7ea71b0902
USER root
RUN microdnf install -y gzip util-linux findutils && microdnf clean all
COPY docker/mysql/my.cnf /etc/mysql/conf.d/sigae.cnf
COPY docker/mysql/init.sh /docker-entrypoint-initdb.d/00-sigae-accounts.sh
COPY database/sigae_db_actualizada.sql /docker-entrypoint-initdb.d/10-sigae-schema.sql
COPY docker/mysql/entrypoint.sh docker/mysql/prepare-secrets.sh docker/mysql/client.sh docker/mysql/healthcheck.sh /opt/sigae/
COPY docker/mysql/admin-client.sh /opt/sigae/admin-client.sh
COPY docker/backup/backup.sh /opt/sigae/backup.sh
RUN chmod 0755 /opt/sigae/*.sh \
    && chmod 0644 /etc/mysql/conf.d/sigae.cnf /docker-entrypoint-initdb.d/00-sigae-accounts.sh
ENTRYPOINT ["/opt/sigae/entrypoint.sh"]
CMD ["mysqld"]
