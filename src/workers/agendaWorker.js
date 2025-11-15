require('dotenv').config();
const agenda = require('../config/agenda');
const processPayment = require('../jobs/processPayment');

processPayment(agenda);

(async () => {
  await agenda.start();
  console.log('Agenda worker running');
})();
