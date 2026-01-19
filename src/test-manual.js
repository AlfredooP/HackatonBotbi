const axios = require('axios');

async function test() {
  try {
    await axios.post('http://localhost:5000/api/newsletter/subscribe', {
      email: 'email@email.com'//Email a testear (cambiar por uno válido)
    });
    console.log('Suscrito');

    // Enviar newsletter
    const result = await axios.post('http://localhost:5000/api/newsletter/send-now');
    console.log('Newsletter enviado:', result.data);

  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

test();