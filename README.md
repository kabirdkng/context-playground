# Angular Application with Server-Side Control

A full-stack web application built with Angular 17+ frontend and Node.js/Express backend.

## Project Structure

```
├── src/                           # Angular frontend source
│   ├── app/
│   │   ├── components/           # Angular components
│   │   │   ├── dashboard/        # Dashboard component
│   │   │   └── data-list/        # Data management component
│   │   ├── services/             # Angular services
│   │   │   └── api.service.ts   # API communication service
│   │   ├── app.component.*       # Root component
│   │   ├── app.module.ts         # App module
│   │   └── app-routing.module.ts # Routing configuration
│   ├── styles.scss              # Global styles
│   └── main.ts                   # Angular bootstrap file
├── server/
│   └── index.js                  # Express server
├── angular.json                  # Angular CLI configuration
├── tsconfig.json                 # TypeScript configuration
├── package.json                  # Dependencies & scripts
└── README.md                     # This file
```

## Features

- **Angular 17+**: Modern frontend framework with TypeScript
- **Node.js + Express**: Backend API server
- **CORS Enabled**: Cross-origin resource sharing configured
- **RESTful API**: Full CRUD operations on backend
- **Type-Safe Services**: Angular services with typed API responses
- **Component-Based UI**: Modular and reusable components
- **Form Validation**: Client-side form validation
- **Responsive Design**: Mobile-friendly UI with SCSS styling

## Installation

### Prerequisites

- Node.js (v18 or higher)
- npm (v9 or higher)

### Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Install Angular CLI globally (optional):**
   ```bash
   npm install -g @angular/cli
   ```

## Development

### Start Both Frontend & Backend

Run the development server with both Angular frontend and Express backend:

```bash
npm start
```

This command runs:
- Angular dev server: http://localhost:4200
- Express API server: http://localhost:3000

### Start Only Backend

```bash
npm run dev:server
```

Server will run on http://localhost:3000

### Start Only Frontend

```bash
ng serve
```

Frontend will run on http://localhost:4200

## API Endpoints

### Status & Health

- **GET** `/api/status` - Get server status
- **GET** `/health` - Health check endpoint

### Data Management

- **GET** `/api/data` - Get all data items
- **GET** `/api/data/:id` - Get specific item
- **POST** `/api/data` - Create new item
  ```json
  {
    "name": "Item Name",
    "description": "Item description"
  }
  ```
- **PUT** `/api/data/:id` - Update item
  ```json
  {
    "name": "Updated Name",
    "description": "Updated description"
  }
  ```
- **DELETE** `/api/data/:id` - Delete item

## Building for Production

### Build Angular App

```bash
npm run build
```

Output will be in `dist/context-playground/`

### Production Considerations

- Replace in-memory data store with a real database
- Implement authentication & authorization
- Add error handling and logging
- Set up environment variables
- Configure HTTPS
- Implement rate limiting
- Add request validation middleware

## Testing

Run unit tests:

```bash
ng test
```

## Usage

1. Navigate to http://localhost:4200
2. View dashboard with server status
3. Go to "Data" section to manage items
4. Create, edit, and delete data items
5. Data persists in the backend server

## Technologies Used

- **Frontend**: Angular 17+, TypeScript, SCSS, RxJS
- **Backend**: Node.js, Express.js
- **Communication**: HTTP/REST, CORS
- **Build Tools**: Angular CLI, Webpack
- **Package Manager**: npm

## Environment Configuration

Create a `.env` file in the root directory for production settings:

```
PORT=3000
NODE_ENV=production
ANGULAR_PORT=4200
```

## Troubleshooting

### CORS Errors
- Ensure both servers are running
- Check that Angular is on localhost:4200
- Verify server is on localhost:3000

### Port Already in Use
- Change ports in server configuration
- Or kill existing processes on those ports

### Dependencies Installation Fails
- Clear npm cache: `npm cache clean --force`
- Delete node_modules: `rm -rf node_modules`
- Reinstall: `npm install`

## Next Steps

1. **Database Integration**: Add MongoDB, PostgreSQL, or SQLite
2. **Authentication**: Implement JWT or OAuth
3. **Real-time Updates**: Add WebSocket support
4. **File Upload**: Implement file handling
5. **Advanced Forms**: Add dynamic form generation
6. **State Management**: Integrate NgRx or Akita
7. **Testing**: Add Jasmine/Karma tests
8. **Deployment**: Deploy to AWS, Vercel, Heroku, etc.

## License

See LICENSE file for details.

## Support

For issues and questions, please refer to the documentation or create an issue in the repository.
