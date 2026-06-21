-- Миграция: добавление связей между таблицами boxseo
-- Запустите в MySQL Workbench, если база уже создана без внешних ключей.

USE boxseo;

-- 1. Тренер для персональных тренировок (если ещё нет)
INSERT INTO coaches (name, photo, qualification, achievements)
SELECT 'Любой тренер', '/images/get_img.jpg', 'По согласованию', 'Индивидуальные занятия'
WHERE NOT EXISTS (SELECT 1 FROM coaches WHERE name = 'Любой тренер');

-- 2. schedule: training_id, coach_id (выполняйте один раз)
ALTER TABLE schedule ADD COLUMN training_id INT NULL;
ALTER TABLE schedule ADD COLUMN coach_id INT NULL;

UPDATE schedule s
JOIN trainings t ON t.title = s.training_title
SET s.training_id = t.id
WHERE s.training_id IS NULL;

UPDATE schedule s
JOIN coaches c ON c.name = s.coach_name
SET s.coach_id = c.id
WHERE s.coach_id IS NULL;

ALTER TABLE schedule DROP COLUMN training_title;
ALTER TABLE schedule DROP COLUMN coach_name;

ALTER TABLE schedule MODIFY training_id INT NOT NULL;
ALTER TABLE schedule MODIFY coach_id INT NOT NULL;

ALTER TABLE schedule
  ADD CONSTRAINT fk_schedule_training
    FOREIGN KEY (training_id) REFERENCES trainings (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE schedule
  ADD CONSTRAINT fk_schedule_coach
    FOREIGN KEY (coach_id) REFERENCES coaches (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;

-- 3. applications: training_id, user_id
ALTER TABLE applications ADD COLUMN training_id INT NULL;
ALTER TABLE applications ADD COLUMN user_id INT NULL;

UPDATE applications a
JOIN trainings t ON t.title = a.training_title
SET a.training_id = t.id
WHERE a.training_id IS NULL;

UPDATE applications a
JOIN users u ON LOWER(u.email) = LOWER(a.email)
SET a.user_id = u.id
WHERE a.user_id IS NULL;

ALTER TABLE applications DROP COLUMN training_title;

ALTER TABLE applications MODIFY training_id INT NOT NULL;

ALTER TABLE applications
  ADD CONSTRAINT fk_applications_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE applications
  ADD CONSTRAINT fk_applications_training
    FOREIGN KEY (training_id) REFERENCES trainings (id)
    ON UPDATE CASCADE ON DELETE RESTRICT;
