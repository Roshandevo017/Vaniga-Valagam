# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.




### React
For each operation, there is a wrapper hook that can be used to call the operation.

Here are all of the hooks that get generated:
```ts
import { useCreateBusiness, useCreateBranch, useUpdateBranch, useCreateUserProfile, useCreateRole, useCreateBusinessMembership, useCreateUserRole, useUpdateUserLastLogin, useRegisterBusinessOwner, useUpdateBusinessProfile } from '@dataconnect/generated/react';
// The types of these hooks are available in react/index.d.ts

const { data, isPending, isSuccess, isError, error } = useCreateBusiness(createBusinessVars);

const { data, isPending, isSuccess, isError, error } = useCreateBranch(createBranchVars);

const { data, isPending, isSuccess, isError, error } = useUpdateBranch(updateBranchVars);

const { data, isPending, isSuccess, isError, error } = useCreateUserProfile(createUserProfileVars);

const { data, isPending, isSuccess, isError, error } = useCreateRole(createRoleVars);

const { data, isPending, isSuccess, isError, error } = useCreateBusinessMembership(createBusinessMembershipVars);

const { data, isPending, isSuccess, isError, error } = useCreateUserRole(createUserRoleVars);

const { data, isPending, isSuccess, isError, error } = useUpdateUserLastLogin(updateUserLastLoginVars);

const { data, isPending, isSuccess, isError, error } = useRegisterBusinessOwner(registerBusinessOwnerVars);

const { data, isPending, isSuccess, isError, error } = useUpdateBusinessProfile(updateBusinessProfileVars);

```

Here's an example from a different generated SDK:

```ts
import { useListAllMovies } from '@dataconnect/generated/react';

function MyComponent() {
  const { isLoading, data, error } = useListAllMovies();
  if(isLoading) {
    return <div>Loading...</div>
  }
  if(error) {
    return <div> An Error Occurred: {error} </div>
  }
}

// App.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MyComponent from './my-component';

function App() {
  const queryClient = new QueryClient();
  return <QueryClientProvider client={queryClient}>
    <MyComponent />
  </QueryClientProvider>
}
```



## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { createBusiness, createBranch, updateBranch, createUserProfile, createRole, createBusinessMembership, createUserRole, updateUserLastLogin, registerBusinessOwner, updateBusinessProfile } from '@dataconnect/generated';


// Operation CreateBusiness:  For variables, look at type CreateBusinessVars in ../index.d.ts
const { data } = await CreateBusiness(dataConnect, createBusinessVars);

// Operation CreateBranch:  For variables, look at type CreateBranchVars in ../index.d.ts
const { data } = await CreateBranch(dataConnect, createBranchVars);

// Operation UpdateBranch:  For variables, look at type UpdateBranchVars in ../index.d.ts
const { data } = await UpdateBranch(dataConnect, updateBranchVars);

// Operation CreateUserProfile:  For variables, look at type CreateUserProfileVars in ../index.d.ts
const { data } = await CreateUserProfile(dataConnect, createUserProfileVars);

// Operation CreateRole:  For variables, look at type CreateRoleVars in ../index.d.ts
const { data } = await CreateRole(dataConnect, createRoleVars);

// Operation CreateBusinessMembership:  For variables, look at type CreateBusinessMembershipVars in ../index.d.ts
const { data } = await CreateBusinessMembership(dataConnect, createBusinessMembershipVars);

// Operation CreateUserRole:  For variables, look at type CreateUserRoleVars in ../index.d.ts
const { data } = await CreateUserRole(dataConnect, createUserRoleVars);

// Operation UpdateUserLastLogin:  For variables, look at type UpdateUserLastLoginVars in ../index.d.ts
const { data } = await UpdateUserLastLogin(dataConnect, updateUserLastLoginVars);

// Operation RegisterBusinessOwner:  For variables, look at type RegisterBusinessOwnerVars in ../index.d.ts
const { data } = await RegisterBusinessOwner(dataConnect, registerBusinessOwnerVars);

// Operation UpdateBusinessProfile:  For variables, look at type UpdateBusinessProfileVars in ../index.d.ts
const { data } = await UpdateBusinessProfile(dataConnect, updateBusinessProfileVars);


```