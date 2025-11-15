const Agenda = require('agenda');

const agenda = new Agenda({
    db:{
        address:'mongodb://localhost:27017/Evook',
        collection:'jobs'
    },
    processEvery: '1 second' // faster polling for de
})

module.exports = agenda;