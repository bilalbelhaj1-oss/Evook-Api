const jwt = require('jsonwebtoken');

const createToken = (data, key, duration) => {
    const token =  jwt.sign(
        data,
        key,
        { expiresIn: duration }
    )
    return token;
}

const createEmailHtml = (title, message, link) => `
  <h3>${title}</h3>
  <p>${message}</p>
  ${link ? `<a href="${link}">${link}</a>` : ''}
`;

module.exports = {createToken, createEmailHtml}