<!-- PROJECT LOGO -->
<br />
<div align="center">
  <img src="./swop_logo.png" alt="Logo" width="120" height="120">

  <h3 align="center">SWOP - Backend</h3>

  <p align="center">
    Secure REST API cross-platfrom server with Nodejs, Express, Mongoose & JsonWebToken
    <br />
    <a href="https://swop-tech.postman.co/workspace/7dfdb392-59cc-465a-85b8-9899d287e818/collection/10809481-5b3905f4-101b-46e0-8b95-c4884617c14e?action=share&creator=10809481"><strong>Explore the docs »</strong></a>
    <br />
  </p>
</div>

## Installing on local machine

### 1. Clone repository

run the command

    git clone https://github.com/your-org/swop-app-api.git

### 2. Install dependencies

navigate to the project directory and
run the command

    npm i

### 3. Environment variable

Create .env file and add these environment variable

    NODE_ENV =
    MONGODB_URI =
    JWT_SECRET =
    JWT_EXPIRES_IN =
    SEND_GRID_KEY =

### 4. Now run the command

    npm run dev

## Developer Hint

### Lint source

run the command

    npm run eslint

It will show warnings and errors if there is any formatting issue. In case of no formatting issue, it will show nothing.

## Includes API Server utilities:

- [morgan](https://www.npmjs.com/package/morgan)
  - HTTP request logger middleware for node.js
- [helmet](https://www.npmjs.com/package/helmet)
  - Helmet helps you secure your Express apps by setting various HTTP headers. It's not a silver bullet, but it can help!
- [dotenv](https://www.npmjs.com/package/dotenv)
  - Dotenv is a zero-dependency module that loads environment variables from a `.env` file into `process.env`
- [cors](https://www.npmjs.com/package/cors)
  - CORS is a node.js package for providing a Connect/Express middleware that can be used to enable CORS with various options.

## Development utilities:

- [nodemon](https://www.npmjs.com/package/nodemon)
  - nodemon is a tool that helps develop node.js based applications by automatically restarting the node application when file changes in the directory are detected.
- [eslint](https://www.npmjs.com/package/eslint)
  - ESLint is a tool for identifying and reporting on patterns found in ECMAScript/JavaScript code.
- [jest](https://www.npmjs.com/package/jest)
  - Jest is a delightful JavaScript Testing Framework with a focus on simplicity.
- [supertest](https://www.npmjs.com/package/supertest)
  - HTTP assertions made easy via superagent.
