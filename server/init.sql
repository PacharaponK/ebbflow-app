\getenv password APP_PASSWORD
create role ebbflow login password :'password' nosuperuser nobypassrls;
grant create on schema public to ebbflow;
