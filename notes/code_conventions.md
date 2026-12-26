# Dataspace Code Conventions January 2026

1. Backend APIs follow a Model, Route, Service structure. All of the Models are stored in models/ routes inside of /routes and services in /services. Every new representation of the code base thart requires backend APIs will have all 3 files representing models, routes, and services.

2. The Models hold all of the objects returned from the services & the objects for returning information from the database. Each bject returned must be correctly typed with Pydantic. 

3. routes are backend recieving API endpoints, data will be recieved from these routes while validating that the user is securely logged in. 

4. All of the Services that match and call Backend services will exist inside of the frontend/services files. 

5. The service files on the frontend will define all of the objects which will be exactly the same as the backend objects. This means that there is no conversion between snake case and camel case. I personally believe doing this conversion for objects adds complexity.

6. The arguments used to send information to the backend will additionally follow snake case. This means if you need to send dataset_id as an argument to the backend with a header then the endpoint will call the variable name dataset_id.

7. The .tsx files will follow a camelCase naming convention. Calling the API's the arguments will be camelCase and returned objects from APIs also need to be named in camel case. 