const app = document.querySelector('#app');
if (app === null) {
  throw new Error('index.html has no element with the id app');
}

const heading = document.createElement('h1');
heading.textContent = document.title;
app.append(heading);
