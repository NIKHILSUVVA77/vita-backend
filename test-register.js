import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:4000/api/v1',
  withCredentials: true
});

async function testRegister() {
  try {
    const payload = {
      name: 'John Doe',
      email: `test${Date.now()}@example.com`,
      password: 'password123',
      phone: '1234567890',
      designation: 'Software Engineer',
      department: 'IT',
      employeeId: 'EMP001',
      attendanceSettings: {
        workType: 'Office',
        shiftTiming: '14:00 - 22:00',
        breakPolicy: 'auto'
      },
      role: 'user'
    };

    console.log('Sending registration request with payload:', JSON.stringify(payload, null, 2));
    const response = await api.post('/auth/register', payload);
    console.log('✓ Registration successful:', response.data);
  } catch (error) {
    console.error('✗ Registration failed:');
    console.error('Status:', error.response?.status);
    console.error('Data:', error.response?.data);
    console.error('Message:', error.message);
  }
}

testRegister();
