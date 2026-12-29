\set ON_ERROR_STOP on
\prompt 'Type GRANT-greenfuel_prod after target and release verification: ' answer
SELECT :'answer'='GRANT-greenfuel_prod' AND current_database()='greenfuel_prod'
 AND session_user='greenfuel_prod_migrator' AND current_user=session_user
 AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432
 AND pg_get_userbyid(datdba)='greenfuel_prod_owner'
 AND EXISTS(SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
 AND (SELECT count(*)=26 AND bool_and(finished_at IS NOT NULL AND rolled_back_at IS NULL) AND bool_or(migration_name='0026_onboarding') FROM public._prisma_migrations)
 AS ready FROM pg_database WHERE datname=current_database() \gset
\if :ready
BEGIN;
SET LOCAL search_path=public;
GRANT SELECT,INSERT ON plant,app_user,membership,auth_session,audit_event,assignment,product_model,complaint_status_event,complaint,customer,dealer,customer_plant,dealer_token,intake_limit,challan,dispatch_plan,dispatch,email_delivery,escalation_event,zone,state,delivery,closure_event,mail_policy,repair_event,return_event,rtp_request,product_unit,field_visit,complaint_decision,notice,case_note,case_photo,password_link,customer_message,complaint_rating,sign_in_code,app_error TO greenfuel_prod_app;
GRANT UPDATE(code,name,active) ON plant TO greenfuel_prod_app;
GRANT UPDATE(display_name,login_key,email,active) ON app_user TO greenfuel_prod_app;
GRANT UPDATE(ended_at,ended_by) ON membership TO greenfuel_prod_app;
GRANT UPDATE(revoked_at) ON auth_session,dealer_token TO greenfuel_prod_app;
GRANT UPDATE(ended_at) ON assignment TO greenfuel_prod_app;
GRANT UPDATE(name,description,active,updated_at) ON product_model TO greenfuel_prod_app;
GRANT UPDATE(details,version,model_id,identification,status,customer_id,unit_id,reported_serial,catalog_request) ON complaint TO greenfuel_prod_app;
GRANT UPDATE(name,phone,email,address,city,postal_code,state_id,active,updated_at,kind) ON customer TO greenfuel_prod_app;
GRANT UPDATE(name,phone,email,address,city,postal_code,state_id,active,updated_at,contact,plant_id,public_enabled) ON dealer TO greenfuel_prod_app;
GRANT UPDATE(active) ON customer_plant TO greenfuel_prod_app;
GRANT UPDATE(window_start,attempts) ON intake_limit TO greenfuel_prod_app;
GRANT UPDATE(status,attempts,next_attempt_at,lease_id,lease_until,sent_at,last_error,provider_id,email_snapshot,last_attempt_at) ON email_delivery TO greenfuel_prod_app;
GRANT UPDATE(name,active) ON zone,state TO greenfuel_prod_app;
GRANT UPDATE(enabled,changed_at) ON mail_policy TO greenfuel_prod_app;
GRANT UPDATE(status,decided_by,decided_at,decision_notes) ON rtp_request TO greenfuel_prod_app;
GRANT UPDATE(invoice_ref,purchase_date,remarks,updated_at) ON product_unit TO greenfuel_prod_app;
GRANT UPDATE(read_at) ON notice TO greenfuel_prod_app;
GRANT UPDATE(status,attempts,next_attempt_at,sent_at,last_error) ON customer_message TO greenfuel_prod_app;
GRANT UPDATE(attempts,used_at,voided_at) ON sign_in_code TO greenfuel_prod_app;
GRANT UPDATE(count,last_at,message,trace,solved_at) ON app_error TO greenfuel_prod_app;
GRANT SELECT(migration_name,finished_at,rolled_back_at) ON _prisma_migrations TO greenfuel_prod_app;
GRANT UPDATE(voided_at) ON password_link TO greenfuel_prod_app;
GRANT SELECT,INSERT ON api_receipt,push_device,push_policy,push_delivery,app_release,app_invite,onboarding TO greenfuel_prod_app;
GRANT UPDATE(app_at,welcomed_at) ON onboarding TO greenfuel_prod_app;
GRANT UPDATE(session_id,name,app_version,seen_at,revoked_at,revoked_reason) ON push_device TO greenfuel_prod_app;
GRANT UPDATE(enabled,changed_at) ON push_policy TO greenfuel_prod_app;
GRANT UPDATE(status,attempts,next_attempt_at,lease_id,lease_until,accepted_at,provider_id,last_error) ON push_delivery TO greenfuel_prod_app;
GRANT UPDATE(minimum_build,notes,published_at,withdrawn_at) ON app_release TO greenfuel_prod_app;
GRANT UPDATE(revoked_at) ON app_invite TO greenfuel_prod_app;
GRANT EXECUTE ON FUNCTION change_own_password(text,text,text),redeem_password_link(text,text) TO greenfuel_prod_app;
COMMIT;
\else
 SELECT 1/0;
\endif
