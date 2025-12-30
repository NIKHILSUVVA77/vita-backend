-- Update employee status to inactive
UPDATE employees
SET status = 'inactive'
WHERE employee_id = 101;

-- Verify the update
SELECT employee_id, status 
FROM employees 
WHERE employee_id = 101;

