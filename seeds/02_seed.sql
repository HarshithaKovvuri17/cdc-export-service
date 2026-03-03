-- 02_seed.sql
-- Idempotent seed: generates 100,000+ users with realistic timestamps
-- Only runs if the users table is empty

DO $$
DECLARE
    batch_size INT := 1000;
    total_users INT := 100000;
    num_batches INT;
    i INT;
    j INT;
    base_time TIMESTAMP WITH TIME ZONE;
    rand_created TIMESTAMP WITH TIME ZONE;
    rand_updated TIMESTAMP WITH TIME ZONE;
    user_count INT;
BEGIN
    -- Check if data already exists (idempotent)
    SELECT COUNT(*) INTO user_count FROM users;
    IF user_count >= total_users THEN
        RAISE NOTICE 'Users table already has % records. Skipping seed.', user_count;
        RETURN;
    END IF;

    -- If there are some records but fewer than expected, skip to avoid partial duplication
    IF user_count > 0 THEN
        RAISE NOTICE 'Users table has % records (partial). Skipping seed to avoid duplicates.', user_count;
        RETURN;
    END IF;

    num_batches := total_users / batch_size;
    base_time := NOW() - INTERVAL '30 days';

    RAISE NOTICE 'Seeding % users in % batches...', total_users, num_batches;

    FOR i IN 0..num_batches - 1 LOOP
        INSERT INTO users (name, email, created_at, updated_at, is_deleted)
        SELECT
            'User_' || (i * batch_size + gs) AS name,
            'user_' || (i * batch_size + gs) || '_' || floor(random() * 10000)::int || '@example.com' AS email,
            base_time + (random() * 30) * INTERVAL '1 day' AS created_at,
            base_time + (random() * 30) * INTERVAL '1 day' AS updated_at,
            (random() < 0.015) AS is_deleted  -- ~1.5% soft deleted
        FROM generate_series(1, batch_size) AS gs;

        IF (i + 1) % 10 = 0 THEN
            RAISE NOTICE 'Inserted % users...', (i + 1) * batch_size;
        END IF;
    END LOOP;

    -- Ensure updated_at >= created_at for all records
    UPDATE users SET updated_at = created_at WHERE updated_at < created_at;

    -- Mark some records as updated more recently (simulate updates over time)
    UPDATE users
    SET updated_at = created_at + (random() * 15) * INTERVAL '1 day',
        name = name || '_updated'
    WHERE id % 7 = 0 AND is_deleted = FALSE;

    -- Ensure updated_at doesn't exceed current time
    UPDATE users SET updated_at = NOW() WHERE updated_at > NOW();

    SELECT COUNT(*) INTO user_count FROM users;
    RAISE NOTICE 'Seeding complete. Total users: %', user_count;
END$$;
