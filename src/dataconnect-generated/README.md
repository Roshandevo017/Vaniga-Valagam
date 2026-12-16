# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `example`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

**If you're looking for the `React README`, you can find it at [`dataconnect-generated/react/README.md`](./react/README.md)**

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetBusinessBySlug*](#getbusinessbyslug)
  - [*ListBranchesByBusiness*](#listbranchesbybusiness)
  - [*GetBranchById*](#getbranchbyid)
  - [*GetBranchByCode*](#getbranchbycode)
  - [*ListMembershipsByBusiness*](#listmembershipsbybusiness)
  - [*GetUserProfileByAuthUid*](#getuserprofilebyauthuid)
  - [*GetUserProfileByPhone*](#getuserprofilebyphone)
  - [*ListMembershipsByUser*](#listmembershipsbyuser)
  - [*ListUserRolesByMembership*](#listuserrolesbymembership)
  - [*GetSubscriptionByBusiness*](#getsubscriptionbybusiness)
  - [*GetBusinessDetails*](#getbusinessdetails)
  - [*ListCustomersByBusiness*](#listcustomersbybusiness)
  - [*GetCustomerById*](#getcustomerbyid)
  - [*ListProductCategoriesByBusiness*](#listproductcategoriesbybusiness)
  - [*ListProductsByBusiness*](#listproductsbybusiness)
  - [*GetProductById*](#getproductbyid)
  - [*ListSuppliersByBusiness*](#listsuppliersbybusiness)
  - [*GetSupplierById*](#getsupplierbyid)
  - [*ListGstRegistrationsByBusiness*](#listgstregistrationsbybusiness)
  - [*ListSupportTickets*](#listsupporttickets)
  - [*ListSupportTicketsByBusiness*](#listsupportticketsbybusiness)
  - [*ListSupportTicketMessages*](#listsupportticketmessages)
  - [*ListPlatformAnnouncements*](#listplatformannouncements)
  - [*ListAnnouncementDismissalsForUser*](#listannouncementdismissalsforuser)
  - [*GetOnlineShopByBusiness*](#getonlineshopbybusiness)
  - [*GetOnlineShopBySlug*](#getonlineshopbyslug)
  - [*ListPublishedProductsForShop*](#listpublishedproductsforshop)
  - [*GetPublishedProductById*](#getpublishedproductbyid)
  - [*GetInventoryForShop*](#getinventoryforshop)
  - [*GetOnlineOrdersForBusiness*](#getonlineordersforbusiness)
  - [*GetOnlineOrderById*](#getonlineorderbyid)
  - [*GetInventoryReservationsForOrder*](#getinventoryreservationsfororder)
- [**Mutations**](#mutations)
  - [*CreateBusiness*](#createbusiness)
  - [*CreateBranch*](#createbranch)
  - [*UpdateBranch*](#updatebranch)
  - [*CreateUserProfile*](#createuserprofile)
  - [*CreateRole*](#createrole)
  - [*CreateBusinessMembership*](#createbusinessmembership)
  - [*CreateUserRole*](#createuserrole)
  - [*UpdateUserLastLogin*](#updateuserlastlogin)
  - [*RegisterBusinessOwner*](#registerbusinessowner)
  - [*UpdateBusinessProfile*](#updatebusinessprofile)
  - [*CreateCustomer*](#createcustomer)
  - [*UpdateCustomer*](#updatecustomer)
  - [*CreateProductCategory*](#createproductcategory)
  - [*UpdateProductCategory*](#updateproductcategory)
  - [*CreateProduct*](#createproduct)
  - [*UpdateProduct*](#updateproduct)
  - [*CreateSupplier*](#createsupplier)
  - [*UpdateSupplier*](#updatesupplier)
  - [*CreateGstRegistration*](#creategstregistration)
  - [*UpdateGstRegistration*](#updategstregistration)
  - [*DeleteGstRegistration*](#deletegstregistration)
  - [*DismissPlatformAnnouncement*](#dismissplatformannouncement)
  - [*CreateOnlineShop*](#createonlineshop)
  - [*UpdateOnlineShop*](#updateonlineshop)
  - [*UpdateOnlineShopStatus*](#updateonlineshopstatus)
  - [*PublishProduct*](#publishproduct)
  - [*CreateInventoryReservation*](#createinventoryreservation)
  - [*UpdateInventoryReservation*](#updateinventoryreservation)
  - [*ReleaseInventoryReservation*](#releaseinventoryreservation)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `example`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@dataconnect/generated` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `example` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## GetBusinessBySlug
You can execute the `GetBusinessBySlug` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getBusinessBySlug(vars: GetBusinessBySlugVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessBySlugData, GetBusinessBySlugVariables>;

interface GetBusinessBySlugRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBusinessBySlugVariables): QueryRef<GetBusinessBySlugData, GetBusinessBySlugVariables>;
}
export const getBusinessBySlugRef: GetBusinessBySlugRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getBusinessBySlug(dc: DataConnect, vars: GetBusinessBySlugVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessBySlugData, GetBusinessBySlugVariables>;

interface GetBusinessBySlugRef {
  ...
  (dc: DataConnect, vars: GetBusinessBySlugVariables): QueryRef<GetBusinessBySlugData, GetBusinessBySlugVariables>;
}
export const getBusinessBySlugRef: GetBusinessBySlugRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getBusinessBySlugRef:
```typescript
const name = getBusinessBySlugRef.operationName;
console.log(name);
```

### Variables
The `GetBusinessBySlug` query requires an argument of type `GetBusinessBySlugVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetBusinessBySlugVariables {
  slug: string;
}
```
### Return Type
Recall that executing the `GetBusinessBySlug` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetBusinessBySlugData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetBusinessBySlugData {
  businesses: ({
    id: UUIDString;
    name: string;
    slug: string;
    isActive: boolean;
    createdAt: TimestampString;
  } & Business_Key)[];
}
```
### Using `GetBusinessBySlug`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getBusinessBySlug, GetBusinessBySlugVariables } from '@dataconnect/generated';

// The `GetBusinessBySlug` query requires an argument of type `GetBusinessBySlugVariables`:
const getBusinessBySlugVars: GetBusinessBySlugVariables = {
  slug: ..., 
};

// Call the `getBusinessBySlug()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getBusinessBySlug(getBusinessBySlugVars);
// Variables can be defined inline as well.
const { data } = await getBusinessBySlug({ slug: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getBusinessBySlug(dataConnect, getBusinessBySlugVars);

console.log(data.businesses);

// Or, you can use the `Promise` API.
getBusinessBySlug(getBusinessBySlugVars).then((response) => {
  const data = response.data;
  console.log(data.businesses);
});
```

### Using `GetBusinessBySlug`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getBusinessBySlugRef, GetBusinessBySlugVariables } from '@dataconnect/generated';

// The `GetBusinessBySlug` query requires an argument of type `GetBusinessBySlugVariables`:
const getBusinessBySlugVars: GetBusinessBySlugVariables = {
  slug: ..., 
};

// Call the `getBusinessBySlugRef()` function to get a reference to the query.
const ref = getBusinessBySlugRef(getBusinessBySlugVars);
// Variables can be defined inline as well.
const ref = getBusinessBySlugRef({ slug: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getBusinessBySlugRef(dataConnect, getBusinessBySlugVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.businesses);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.businesses);
});
```

## ListBranchesByBusiness
You can execute the `ListBranchesByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listBranchesByBusiness(vars: ListBranchesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;

interface ListBranchesByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListBranchesByBusinessVariables): QueryRef<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
}
export const listBranchesByBusinessRef: ListBranchesByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listBranchesByBusiness(dc: DataConnect, vars: ListBranchesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;

interface ListBranchesByBusinessRef {
  ...
  (dc: DataConnect, vars: ListBranchesByBusinessVariables): QueryRef<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
}
export const listBranchesByBusinessRef: ListBranchesByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listBranchesByBusinessRef:
```typescript
const name = listBranchesByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListBranchesByBusiness` query requires an argument of type `ListBranchesByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListBranchesByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListBranchesByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListBranchesByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListBranchesByBusinessData {
  branches: ({
    id: UUIDString;
    businessId: UUIDString;
    code: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    timezone: string;
    operatingHours?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Branch_Key)[];
}
```
### Using `ListBranchesByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listBranchesByBusiness, ListBranchesByBusinessVariables } from '@dataconnect/generated';

// The `ListBranchesByBusiness` query requires an argument of type `ListBranchesByBusinessVariables`:
const listBranchesByBusinessVars: ListBranchesByBusinessVariables = {
  businessId: ..., 
};

// Call the `listBranchesByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listBranchesByBusiness(listBranchesByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listBranchesByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listBranchesByBusiness(dataConnect, listBranchesByBusinessVars);

console.log(data.branches);

// Or, you can use the `Promise` API.
listBranchesByBusiness(listBranchesByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.branches);
});
```

### Using `ListBranchesByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listBranchesByBusinessRef, ListBranchesByBusinessVariables } from '@dataconnect/generated';

// The `ListBranchesByBusiness` query requires an argument of type `ListBranchesByBusinessVariables`:
const listBranchesByBusinessVars: ListBranchesByBusinessVariables = {
  businessId: ..., 
};

// Call the `listBranchesByBusinessRef()` function to get a reference to the query.
const ref = listBranchesByBusinessRef(listBranchesByBusinessVars);
// Variables can be defined inline as well.
const ref = listBranchesByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listBranchesByBusinessRef(dataConnect, listBranchesByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.branches);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.branches);
});
```

## GetBranchById
You can execute the `GetBranchById` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getBranchById(vars: GetBranchByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByIdData, GetBranchByIdVariables>;

interface GetBranchByIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBranchByIdVariables): QueryRef<GetBranchByIdData, GetBranchByIdVariables>;
}
export const getBranchByIdRef: GetBranchByIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getBranchById(dc: DataConnect, vars: GetBranchByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByIdData, GetBranchByIdVariables>;

interface GetBranchByIdRef {
  ...
  (dc: DataConnect, vars: GetBranchByIdVariables): QueryRef<GetBranchByIdData, GetBranchByIdVariables>;
}
export const getBranchByIdRef: GetBranchByIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getBranchByIdRef:
```typescript
const name = getBranchByIdRef.operationName;
console.log(name);
```

### Variables
The `GetBranchById` query requires an argument of type `GetBranchByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetBranchByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetBranchById` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetBranchByIdData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetBranchByIdData {
  branch?: {
    id: UUIDString;
    businessId: UUIDString;
    code: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    timezone: string;
    operatingHours?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Branch_Key;
}
```
### Using `GetBranchById`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getBranchById, GetBranchByIdVariables } from '@dataconnect/generated';

// The `GetBranchById` query requires an argument of type `GetBranchByIdVariables`:
const getBranchByIdVars: GetBranchByIdVariables = {
  id: ..., 
};

// Call the `getBranchById()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getBranchById(getBranchByIdVars);
// Variables can be defined inline as well.
const { data } = await getBranchById({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getBranchById(dataConnect, getBranchByIdVars);

console.log(data.branch);

// Or, you can use the `Promise` API.
getBranchById(getBranchByIdVars).then((response) => {
  const data = response.data;
  console.log(data.branch);
});
```

### Using `GetBranchById`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getBranchByIdRef, GetBranchByIdVariables } from '@dataconnect/generated';

// The `GetBranchById` query requires an argument of type `GetBranchByIdVariables`:
const getBranchByIdVars: GetBranchByIdVariables = {
  id: ..., 
};

// Call the `getBranchByIdRef()` function to get a reference to the query.
const ref = getBranchByIdRef(getBranchByIdVars);
// Variables can be defined inline as well.
const ref = getBranchByIdRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getBranchByIdRef(dataConnect, getBranchByIdVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.branch);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.branch);
});
```

## GetBranchByCode
You can execute the `GetBranchByCode` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getBranchByCode(vars: GetBranchByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByCodeData, GetBranchByCodeVariables>;

interface GetBranchByCodeRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBranchByCodeVariables): QueryRef<GetBranchByCodeData, GetBranchByCodeVariables>;
}
export const getBranchByCodeRef: GetBranchByCodeRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getBranchByCode(dc: DataConnect, vars: GetBranchByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<GetBranchByCodeData, GetBranchByCodeVariables>;

interface GetBranchByCodeRef {
  ...
  (dc: DataConnect, vars: GetBranchByCodeVariables): QueryRef<GetBranchByCodeData, GetBranchByCodeVariables>;
}
export const getBranchByCodeRef: GetBranchByCodeRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getBranchByCodeRef:
```typescript
const name = getBranchByCodeRef.operationName;
console.log(name);
```

### Variables
The `GetBranchByCode` query requires an argument of type `GetBranchByCodeVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetBranchByCodeVariables {
  businessId: UUIDString;
  code: string;
}
```
### Return Type
Recall that executing the `GetBranchByCode` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetBranchByCodeData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetBranchByCodeData {
  branches: ({
    id: UUIDString;
    businessId: UUIDString;
    code: string;
  } & Branch_Key)[];
}
```
### Using `GetBranchByCode`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getBranchByCode, GetBranchByCodeVariables } from '@dataconnect/generated';

// The `GetBranchByCode` query requires an argument of type `GetBranchByCodeVariables`:
const getBranchByCodeVars: GetBranchByCodeVariables = {
  businessId: ..., 
  code: ..., 
};

// Call the `getBranchByCode()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getBranchByCode(getBranchByCodeVars);
// Variables can be defined inline as well.
const { data } = await getBranchByCode({ businessId: ..., code: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getBranchByCode(dataConnect, getBranchByCodeVars);

console.log(data.branches);

// Or, you can use the `Promise` API.
getBranchByCode(getBranchByCodeVars).then((response) => {
  const data = response.data;
  console.log(data.branches);
});
```

### Using `GetBranchByCode`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getBranchByCodeRef, GetBranchByCodeVariables } from '@dataconnect/generated';

// The `GetBranchByCode` query requires an argument of type `GetBranchByCodeVariables`:
const getBranchByCodeVars: GetBranchByCodeVariables = {
  businessId: ..., 
  code: ..., 
};

// Call the `getBranchByCodeRef()` function to get a reference to the query.
const ref = getBranchByCodeRef(getBranchByCodeVars);
// Variables can be defined inline as well.
const ref = getBranchByCodeRef({ businessId: ..., code: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getBranchByCodeRef(dataConnect, getBranchByCodeVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.branches);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.branches);
});
```

## ListMembershipsByBusiness
You can execute the `ListMembershipsByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listMembershipsByBusiness(vars: ListMembershipsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;

interface ListMembershipsByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListMembershipsByBusinessVariables): QueryRef<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
}
export const listMembershipsByBusinessRef: ListMembershipsByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listMembershipsByBusiness(dc: DataConnect, vars: ListMembershipsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;

interface ListMembershipsByBusinessRef {
  ...
  (dc: DataConnect, vars: ListMembershipsByBusinessVariables): QueryRef<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
}
export const listMembershipsByBusinessRef: ListMembershipsByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listMembershipsByBusinessRef:
```typescript
const name = listMembershipsByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListMembershipsByBusiness` query requires an argument of type `ListMembershipsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListMembershipsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListMembershipsByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListMembershipsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListMembershipsByBusinessData {
  businessMemberships: ({
    id: UUIDString;
    businessId: UUIDString;
    userId: UUIDString;
    branchId?: UUIDString | null;
    status: string;
    isActive: boolean;
    user: {
      id: UUIDString;
      fullName: string;
      email?: string | null;
    } & UserProfile_Key;
  } & BusinessMembership_Key)[];
}
```
### Using `ListMembershipsByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listMembershipsByBusiness, ListMembershipsByBusinessVariables } from '@dataconnect/generated';

// The `ListMembershipsByBusiness` query requires an argument of type `ListMembershipsByBusinessVariables`:
const listMembershipsByBusinessVars: ListMembershipsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listMembershipsByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listMembershipsByBusiness(listMembershipsByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listMembershipsByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listMembershipsByBusiness(dataConnect, listMembershipsByBusinessVars);

console.log(data.businessMemberships);

// Or, you can use the `Promise` API.
listMembershipsByBusiness(listMembershipsByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.businessMemberships);
});
```

### Using `ListMembershipsByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listMembershipsByBusinessRef, ListMembershipsByBusinessVariables } from '@dataconnect/generated';

// The `ListMembershipsByBusiness` query requires an argument of type `ListMembershipsByBusinessVariables`:
const listMembershipsByBusinessVars: ListMembershipsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listMembershipsByBusinessRef()` function to get a reference to the query.
const ref = listMembershipsByBusinessRef(listMembershipsByBusinessVars);
// Variables can be defined inline as well.
const ref = listMembershipsByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listMembershipsByBusinessRef(dataConnect, listMembershipsByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.businessMemberships);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.businessMemberships);
});
```

## GetUserProfileByAuthUid
You can execute the `GetUserProfileByAuthUid` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getUserProfileByAuthUid(vars: GetUserProfileByAuthUidVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;

interface GetUserProfileByAuthUidRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetUserProfileByAuthUidVariables): QueryRef<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
}
export const getUserProfileByAuthUidRef: GetUserProfileByAuthUidRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getUserProfileByAuthUid(dc: DataConnect, vars: GetUserProfileByAuthUidVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;

interface GetUserProfileByAuthUidRef {
  ...
  (dc: DataConnect, vars: GetUserProfileByAuthUidVariables): QueryRef<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
}
export const getUserProfileByAuthUidRef: GetUserProfileByAuthUidRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getUserProfileByAuthUidRef:
```typescript
const name = getUserProfileByAuthUidRef.operationName;
console.log(name);
```

### Variables
The `GetUserProfileByAuthUid` query requires an argument of type `GetUserProfileByAuthUidVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetUserProfileByAuthUidVariables {
  authUid: string;
}
```
### Return Type
Recall that executing the `GetUserProfileByAuthUid` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetUserProfileByAuthUidData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetUserProfileByAuthUidData {
  userProfiles: ({
    id: UUIDString;
    authUid: string;
    email?: string | null;
    phone?: string | null;
    fullName: string;
    isPlatformAdmin: boolean;
    isActive: boolean;
    lastLoginAt?: TimestampString | null;
  } & UserProfile_Key)[];
}
```
### Using `GetUserProfileByAuthUid`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getUserProfileByAuthUid, GetUserProfileByAuthUidVariables } from '@dataconnect/generated';

// The `GetUserProfileByAuthUid` query requires an argument of type `GetUserProfileByAuthUidVariables`:
const getUserProfileByAuthUidVars: GetUserProfileByAuthUidVariables = {
  authUid: ..., 
};

// Call the `getUserProfileByAuthUid()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getUserProfileByAuthUid(getUserProfileByAuthUidVars);
// Variables can be defined inline as well.
const { data } = await getUserProfileByAuthUid({ authUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getUserProfileByAuthUid(dataConnect, getUserProfileByAuthUidVars);

console.log(data.userProfiles);

// Or, you can use the `Promise` API.
getUserProfileByAuthUid(getUserProfileByAuthUidVars).then((response) => {
  const data = response.data;
  console.log(data.userProfiles);
});
```

### Using `GetUserProfileByAuthUid`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getUserProfileByAuthUidRef, GetUserProfileByAuthUidVariables } from '@dataconnect/generated';

// The `GetUserProfileByAuthUid` query requires an argument of type `GetUserProfileByAuthUidVariables`:
const getUserProfileByAuthUidVars: GetUserProfileByAuthUidVariables = {
  authUid: ..., 
};

// Call the `getUserProfileByAuthUidRef()` function to get a reference to the query.
const ref = getUserProfileByAuthUidRef(getUserProfileByAuthUidVars);
// Variables can be defined inline as well.
const ref = getUserProfileByAuthUidRef({ authUid: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getUserProfileByAuthUidRef(dataConnect, getUserProfileByAuthUidVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userProfiles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfiles);
});
```

## GetUserProfileByPhone
You can execute the `GetUserProfileByPhone` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getUserProfileByPhone(vars: GetUserProfileByPhoneVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;

interface GetUserProfileByPhoneRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetUserProfileByPhoneVariables): QueryRef<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
}
export const getUserProfileByPhoneRef: GetUserProfileByPhoneRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getUserProfileByPhone(dc: DataConnect, vars: GetUserProfileByPhoneVariables, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;

interface GetUserProfileByPhoneRef {
  ...
  (dc: DataConnect, vars: GetUserProfileByPhoneVariables): QueryRef<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
}
export const getUserProfileByPhoneRef: GetUserProfileByPhoneRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getUserProfileByPhoneRef:
```typescript
const name = getUserProfileByPhoneRef.operationName;
console.log(name);
```

### Variables
The `GetUserProfileByPhone` query requires an argument of type `GetUserProfileByPhoneVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetUserProfileByPhoneVariables {
  phone: string;
}
```
### Return Type
Recall that executing the `GetUserProfileByPhone` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetUserProfileByPhoneData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetUserProfileByPhoneData {
  userProfiles: ({
    id: UUIDString;
    authUid: string;
    email?: string | null;
    phone?: string | null;
    fullName: string;
    isPlatformAdmin: boolean;
    isActive: boolean;
  } & UserProfile_Key)[];
}
```
### Using `GetUserProfileByPhone`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getUserProfileByPhone, GetUserProfileByPhoneVariables } from '@dataconnect/generated';

// The `GetUserProfileByPhone` query requires an argument of type `GetUserProfileByPhoneVariables`:
const getUserProfileByPhoneVars: GetUserProfileByPhoneVariables = {
  phone: ..., 
};

// Call the `getUserProfileByPhone()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getUserProfileByPhone(getUserProfileByPhoneVars);
// Variables can be defined inline as well.
const { data } = await getUserProfileByPhone({ phone: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getUserProfileByPhone(dataConnect, getUserProfileByPhoneVars);

console.log(data.userProfiles);

// Or, you can use the `Promise` API.
getUserProfileByPhone(getUserProfileByPhoneVars).then((response) => {
  const data = response.data;
  console.log(data.userProfiles);
});
```

### Using `GetUserProfileByPhone`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getUserProfileByPhoneRef, GetUserProfileByPhoneVariables } from '@dataconnect/generated';

// The `GetUserProfileByPhone` query requires an argument of type `GetUserProfileByPhoneVariables`:
const getUserProfileByPhoneVars: GetUserProfileByPhoneVariables = {
  phone: ..., 
};

// Call the `getUserProfileByPhoneRef()` function to get a reference to the query.
const ref = getUserProfileByPhoneRef(getUserProfileByPhoneVars);
// Variables can be defined inline as well.
const ref = getUserProfileByPhoneRef({ phone: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getUserProfileByPhoneRef(dataConnect, getUserProfileByPhoneVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userProfiles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfiles);
});
```

## ListMembershipsByUser
You can execute the `ListMembershipsByUser` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listMembershipsByUser(vars: ListMembershipsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByUserData, ListMembershipsByUserVariables>;

interface ListMembershipsByUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListMembershipsByUserVariables): QueryRef<ListMembershipsByUserData, ListMembershipsByUserVariables>;
}
export const listMembershipsByUserRef: ListMembershipsByUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listMembershipsByUser(dc: DataConnect, vars: ListMembershipsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListMembershipsByUserData, ListMembershipsByUserVariables>;

interface ListMembershipsByUserRef {
  ...
  (dc: DataConnect, vars: ListMembershipsByUserVariables): QueryRef<ListMembershipsByUserData, ListMembershipsByUserVariables>;
}
export const listMembershipsByUserRef: ListMembershipsByUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listMembershipsByUserRef:
```typescript
const name = listMembershipsByUserRef.operationName;
console.log(name);
```

### Variables
The `ListMembershipsByUser` query requires an argument of type `ListMembershipsByUserVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListMembershipsByUserVariables {
  userId: UUIDString;
}
```
### Return Type
Recall that executing the `ListMembershipsByUser` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListMembershipsByUserData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListMembershipsByUserData {
  businessMemberships: ({
    id: UUIDString;
    businessId: UUIDString;
    userId: UUIDString;
    branchId?: UUIDString | null;
    status: string;
    isActive: boolean;
    business: {
      id: UUIDString;
      name: string;
      slug: string;
      isActive: boolean;
    } & Business_Key;
    branch?: {
      id: UUIDString;
      code: string;
      name: string;
      isActive: boolean;
    } & Branch_Key;
  } & BusinessMembership_Key)[];
}
```
### Using `ListMembershipsByUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listMembershipsByUser, ListMembershipsByUserVariables } from '@dataconnect/generated';

// The `ListMembershipsByUser` query requires an argument of type `ListMembershipsByUserVariables`:
const listMembershipsByUserVars: ListMembershipsByUserVariables = {
  userId: ..., 
};

// Call the `listMembershipsByUser()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listMembershipsByUser(listMembershipsByUserVars);
// Variables can be defined inline as well.
const { data } = await listMembershipsByUser({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listMembershipsByUser(dataConnect, listMembershipsByUserVars);

console.log(data.businessMemberships);

// Or, you can use the `Promise` API.
listMembershipsByUser(listMembershipsByUserVars).then((response) => {
  const data = response.data;
  console.log(data.businessMemberships);
});
```

### Using `ListMembershipsByUser`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listMembershipsByUserRef, ListMembershipsByUserVariables } from '@dataconnect/generated';

// The `ListMembershipsByUser` query requires an argument of type `ListMembershipsByUserVariables`:
const listMembershipsByUserVars: ListMembershipsByUserVariables = {
  userId: ..., 
};

// Call the `listMembershipsByUserRef()` function to get a reference to the query.
const ref = listMembershipsByUserRef(listMembershipsByUserVars);
// Variables can be defined inline as well.
const ref = listMembershipsByUserRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listMembershipsByUserRef(dataConnect, listMembershipsByUserVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.businessMemberships);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.businessMemberships);
});
```

## ListUserRolesByMembership
You can execute the `ListUserRolesByMembership` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listUserRolesByMembership(vars: ListUserRolesByMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;

interface ListUserRolesByMembershipRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListUserRolesByMembershipVariables): QueryRef<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
}
export const listUserRolesByMembershipRef: ListUserRolesByMembershipRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listUserRolesByMembership(dc: DataConnect, vars: ListUserRolesByMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;

interface ListUserRolesByMembershipRef {
  ...
  (dc: DataConnect, vars: ListUserRolesByMembershipVariables): QueryRef<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
}
export const listUserRolesByMembershipRef: ListUserRolesByMembershipRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listUserRolesByMembershipRef:
```typescript
const name = listUserRolesByMembershipRef.operationName;
console.log(name);
```

### Variables
The `ListUserRolesByMembership` query requires an argument of type `ListUserRolesByMembershipVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListUserRolesByMembershipVariables {
  membershipId: UUIDString;
}
```
### Return Type
Recall that executing the `ListUserRolesByMembership` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListUserRolesByMembershipData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListUserRolesByMembershipData {
  userRoles: ({
    id: UUIDString;
    businessId: UUIDString;
    membershipId: UUIDString;
    userId: UUIDString;
    roleId: UUIDString;
    branchId?: UUIDString | null;
    role: {
      id: UUIDString;
      code: string;
      name: string;
    } & Role_Key;
    branch?: {
      id: UUIDString;
      code: string;
      name: string;
      isActive: boolean;
    } & Branch_Key;
  } & UserRole_Key)[];
}
```
### Using `ListUserRolesByMembership`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listUserRolesByMembership, ListUserRolesByMembershipVariables } from '@dataconnect/generated';

// The `ListUserRolesByMembership` query requires an argument of type `ListUserRolesByMembershipVariables`:
const listUserRolesByMembershipVars: ListUserRolesByMembershipVariables = {
  membershipId: ..., 
};

// Call the `listUserRolesByMembership()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listUserRolesByMembership(listUserRolesByMembershipVars);
// Variables can be defined inline as well.
const { data } = await listUserRolesByMembership({ membershipId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listUserRolesByMembership(dataConnect, listUserRolesByMembershipVars);

console.log(data.userRoles);

// Or, you can use the `Promise` API.
listUserRolesByMembership(listUserRolesByMembershipVars).then((response) => {
  const data = response.data;
  console.log(data.userRoles);
});
```

### Using `ListUserRolesByMembership`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listUserRolesByMembershipRef, ListUserRolesByMembershipVariables } from '@dataconnect/generated';

// The `ListUserRolesByMembership` query requires an argument of type `ListUserRolesByMembershipVariables`:
const listUserRolesByMembershipVars: ListUserRolesByMembershipVariables = {
  membershipId: ..., 
};

// Call the `listUserRolesByMembershipRef()` function to get a reference to the query.
const ref = listUserRolesByMembershipRef(listUserRolesByMembershipVars);
// Variables can be defined inline as well.
const ref = listUserRolesByMembershipRef({ membershipId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listUserRolesByMembershipRef(dataConnect, listUserRolesByMembershipVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userRoles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userRoles);
});
```

## GetSubscriptionByBusiness
You can execute the `GetSubscriptionByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getSubscriptionByBusiness(vars: GetSubscriptionByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;

interface GetSubscriptionByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetSubscriptionByBusinessVariables): QueryRef<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
}
export const getSubscriptionByBusinessRef: GetSubscriptionByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getSubscriptionByBusiness(dc: DataConnect, vars: GetSubscriptionByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;

interface GetSubscriptionByBusinessRef {
  ...
  (dc: DataConnect, vars: GetSubscriptionByBusinessVariables): QueryRef<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
}
export const getSubscriptionByBusinessRef: GetSubscriptionByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getSubscriptionByBusinessRef:
```typescript
const name = getSubscriptionByBusinessRef.operationName;
console.log(name);
```

### Variables
The `GetSubscriptionByBusiness` query requires an argument of type `GetSubscriptionByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetSubscriptionByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `GetSubscriptionByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetSubscriptionByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetSubscriptionByBusinessData {
  businessSubscriptions: ({
    id: UUIDString;
    businessId: UUIDString;
    planCode: string;
    billingCycle: string;
    status: string;
    maxBranches: number;
    maxUsers: number;
  } & BusinessSubscription_Key)[];
}
```
### Using `GetSubscriptionByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getSubscriptionByBusiness, GetSubscriptionByBusinessVariables } from '@dataconnect/generated';

// The `GetSubscriptionByBusiness` query requires an argument of type `GetSubscriptionByBusinessVariables`:
const getSubscriptionByBusinessVars: GetSubscriptionByBusinessVariables = {
  businessId: ..., 
};

// Call the `getSubscriptionByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getSubscriptionByBusiness(getSubscriptionByBusinessVars);
// Variables can be defined inline as well.
const { data } = await getSubscriptionByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getSubscriptionByBusiness(dataConnect, getSubscriptionByBusinessVars);

console.log(data.businessSubscriptions);

// Or, you can use the `Promise` API.
getSubscriptionByBusiness(getSubscriptionByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.businessSubscriptions);
});
```

### Using `GetSubscriptionByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getSubscriptionByBusinessRef, GetSubscriptionByBusinessVariables } from '@dataconnect/generated';

// The `GetSubscriptionByBusiness` query requires an argument of type `GetSubscriptionByBusinessVariables`:
const getSubscriptionByBusinessVars: GetSubscriptionByBusinessVariables = {
  businessId: ..., 
};

// Call the `getSubscriptionByBusinessRef()` function to get a reference to the query.
const ref = getSubscriptionByBusinessRef(getSubscriptionByBusinessVars);
// Variables can be defined inline as well.
const ref = getSubscriptionByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getSubscriptionByBusinessRef(dataConnect, getSubscriptionByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.businessSubscriptions);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.businessSubscriptions);
});
```

## GetBusinessDetails
You can execute the `GetBusinessDetails` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getBusinessDetails(vars: GetBusinessDetailsVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessDetailsData, GetBusinessDetailsVariables>;

interface GetBusinessDetailsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetBusinessDetailsVariables): QueryRef<GetBusinessDetailsData, GetBusinessDetailsVariables>;
}
export const getBusinessDetailsRef: GetBusinessDetailsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getBusinessDetails(dc: DataConnect, vars: GetBusinessDetailsVariables, options?: ExecuteQueryOptions): QueryPromise<GetBusinessDetailsData, GetBusinessDetailsVariables>;

interface GetBusinessDetailsRef {
  ...
  (dc: DataConnect, vars: GetBusinessDetailsVariables): QueryRef<GetBusinessDetailsData, GetBusinessDetailsVariables>;
}
export const getBusinessDetailsRef: GetBusinessDetailsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getBusinessDetailsRef:
```typescript
const name = getBusinessDetailsRef.operationName;
console.log(name);
```

### Variables
The `GetBusinessDetails` query requires an argument of type `GetBusinessDetailsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetBusinessDetailsVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetBusinessDetails` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetBusinessDetailsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetBusinessDetailsData {
  business?: {
    id: UUIDString;
    name: string;
    slug: string;
    businessType?: string | null;
    description?: string | null;
    logoUrl?: string | null;
    email: string;
    phone?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    timezone?: string | null;
    currency: string;
    taxIdentifier?: string | null;
    taxRate?: number | null;
    operatingHours?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Business_Key;
}
```
### Using `GetBusinessDetails`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getBusinessDetails, GetBusinessDetailsVariables } from '@dataconnect/generated';

// The `GetBusinessDetails` query requires an argument of type `GetBusinessDetailsVariables`:
const getBusinessDetailsVars: GetBusinessDetailsVariables = {
  id: ..., 
};

// Call the `getBusinessDetails()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getBusinessDetails(getBusinessDetailsVars);
// Variables can be defined inline as well.
const { data } = await getBusinessDetails({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getBusinessDetails(dataConnect, getBusinessDetailsVars);

console.log(data.business);

// Or, you can use the `Promise` API.
getBusinessDetails(getBusinessDetailsVars).then((response) => {
  const data = response.data;
  console.log(data.business);
});
```

### Using `GetBusinessDetails`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getBusinessDetailsRef, GetBusinessDetailsVariables } from '@dataconnect/generated';

// The `GetBusinessDetails` query requires an argument of type `GetBusinessDetailsVariables`:
const getBusinessDetailsVars: GetBusinessDetailsVariables = {
  id: ..., 
};

// Call the `getBusinessDetailsRef()` function to get a reference to the query.
const ref = getBusinessDetailsRef(getBusinessDetailsVars);
// Variables can be defined inline as well.
const ref = getBusinessDetailsRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getBusinessDetailsRef(dataConnect, getBusinessDetailsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.business);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.business);
});
```

## ListCustomersByBusiness
You can execute the `ListCustomersByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listCustomersByBusiness(vars: ListCustomersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;

interface ListCustomersByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListCustomersByBusinessVariables): QueryRef<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
}
export const listCustomersByBusinessRef: ListCustomersByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listCustomersByBusiness(dc: DataConnect, vars: ListCustomersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;

interface ListCustomersByBusinessRef {
  ...
  (dc: DataConnect, vars: ListCustomersByBusinessVariables): QueryRef<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
}
export const listCustomersByBusinessRef: ListCustomersByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listCustomersByBusinessRef:
```typescript
const name = listCustomersByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListCustomersByBusiness` query requires an argument of type `ListCustomersByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListCustomersByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListCustomersByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListCustomersByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListCustomersByBusinessData {
  customers: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    fullName: string;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    segment: string;
    loyaltyTier: string;
    loyaltyPoints: number;
    totalOrders: number;
    totalSpent: number;
    lastPurchaseAt?: TimestampString | null;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Customer_Key)[];
}
```
### Using `ListCustomersByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listCustomersByBusiness, ListCustomersByBusinessVariables } from '@dataconnect/generated';

// The `ListCustomersByBusiness` query requires an argument of type `ListCustomersByBusinessVariables`:
const listCustomersByBusinessVars: ListCustomersByBusinessVariables = {
  businessId: ..., 
};

// Call the `listCustomersByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listCustomersByBusiness(listCustomersByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listCustomersByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listCustomersByBusiness(dataConnect, listCustomersByBusinessVars);

console.log(data.customers);

// Or, you can use the `Promise` API.
listCustomersByBusiness(listCustomersByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.customers);
});
```

### Using `ListCustomersByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listCustomersByBusinessRef, ListCustomersByBusinessVariables } from '@dataconnect/generated';

// The `ListCustomersByBusiness` query requires an argument of type `ListCustomersByBusinessVariables`:
const listCustomersByBusinessVars: ListCustomersByBusinessVariables = {
  businessId: ..., 
};

// Call the `listCustomersByBusinessRef()` function to get a reference to the query.
const ref = listCustomersByBusinessRef(listCustomersByBusinessVars);
// Variables can be defined inline as well.
const ref = listCustomersByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listCustomersByBusinessRef(dataConnect, listCustomersByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.customers);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.customers);
});
```

## GetCustomerById
You can execute the `GetCustomerById` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getCustomerById(vars: GetCustomerByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetCustomerByIdData, GetCustomerByIdVariables>;

interface GetCustomerByIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetCustomerByIdVariables): QueryRef<GetCustomerByIdData, GetCustomerByIdVariables>;
}
export const getCustomerByIdRef: GetCustomerByIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getCustomerById(dc: DataConnect, vars: GetCustomerByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetCustomerByIdData, GetCustomerByIdVariables>;

interface GetCustomerByIdRef {
  ...
  (dc: DataConnect, vars: GetCustomerByIdVariables): QueryRef<GetCustomerByIdData, GetCustomerByIdVariables>;
}
export const getCustomerByIdRef: GetCustomerByIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getCustomerByIdRef:
```typescript
const name = getCustomerByIdRef.operationName;
console.log(name);
```

### Variables
The `GetCustomerById` query requires an argument of type `GetCustomerByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetCustomerByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetCustomerById` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetCustomerByIdData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetCustomerByIdData {
  customer?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    fullName: string;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    segment: string;
    loyaltyTier: string;
    loyaltyPoints: number;
    totalOrders: number;
    totalSpent: number;
    lastPurchaseAt?: TimestampString | null;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Customer_Key;
}
```
### Using `GetCustomerById`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getCustomerById, GetCustomerByIdVariables } from '@dataconnect/generated';

// The `GetCustomerById` query requires an argument of type `GetCustomerByIdVariables`:
const getCustomerByIdVars: GetCustomerByIdVariables = {
  id: ..., 
};

// Call the `getCustomerById()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getCustomerById(getCustomerByIdVars);
// Variables can be defined inline as well.
const { data } = await getCustomerById({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getCustomerById(dataConnect, getCustomerByIdVars);

console.log(data.customer);

// Or, you can use the `Promise` API.
getCustomerById(getCustomerByIdVars).then((response) => {
  const data = response.data;
  console.log(data.customer);
});
```

### Using `GetCustomerById`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getCustomerByIdRef, GetCustomerByIdVariables } from '@dataconnect/generated';

// The `GetCustomerById` query requires an argument of type `GetCustomerByIdVariables`:
const getCustomerByIdVars: GetCustomerByIdVariables = {
  id: ..., 
};

// Call the `getCustomerByIdRef()` function to get a reference to the query.
const ref = getCustomerByIdRef(getCustomerByIdVars);
// Variables can be defined inline as well.
const ref = getCustomerByIdRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getCustomerByIdRef(dataConnect, getCustomerByIdVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.customer);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.customer);
});
```

## ListProductCategoriesByBusiness
You can execute the `ListProductCategoriesByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listProductCategoriesByBusiness(vars: ListProductCategoriesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;

interface ListProductCategoriesByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProductCategoriesByBusinessVariables): QueryRef<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
}
export const listProductCategoriesByBusinessRef: ListProductCategoriesByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listProductCategoriesByBusiness(dc: DataConnect, vars: ListProductCategoriesByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;

interface ListProductCategoriesByBusinessRef {
  ...
  (dc: DataConnect, vars: ListProductCategoriesByBusinessVariables): QueryRef<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
}
export const listProductCategoriesByBusinessRef: ListProductCategoriesByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listProductCategoriesByBusinessRef:
```typescript
const name = listProductCategoriesByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListProductCategoriesByBusiness` query requires an argument of type `ListProductCategoriesByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListProductCategoriesByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListProductCategoriesByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListProductCategoriesByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListProductCategoriesByBusinessData {
  productCategories: ({
    id: UUIDString;
    businessId: UUIDString;
    name: string;
    description?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & ProductCategory_Key)[];
}
```
### Using `ListProductCategoriesByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listProductCategoriesByBusiness, ListProductCategoriesByBusinessVariables } from '@dataconnect/generated';

// The `ListProductCategoriesByBusiness` query requires an argument of type `ListProductCategoriesByBusinessVariables`:
const listProductCategoriesByBusinessVars: ListProductCategoriesByBusinessVariables = {
  businessId: ..., 
};

// Call the `listProductCategoriesByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listProductCategoriesByBusiness(listProductCategoriesByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listProductCategoriesByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listProductCategoriesByBusiness(dataConnect, listProductCategoriesByBusinessVars);

console.log(data.productCategories);

// Or, you can use the `Promise` API.
listProductCategoriesByBusiness(listProductCategoriesByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.productCategories);
});
```

### Using `ListProductCategoriesByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listProductCategoriesByBusinessRef, ListProductCategoriesByBusinessVariables } from '@dataconnect/generated';

// The `ListProductCategoriesByBusiness` query requires an argument of type `ListProductCategoriesByBusinessVariables`:
const listProductCategoriesByBusinessVars: ListProductCategoriesByBusinessVariables = {
  businessId: ..., 
};

// Call the `listProductCategoriesByBusinessRef()` function to get a reference to the query.
const ref = listProductCategoriesByBusinessRef(listProductCategoriesByBusinessVars);
// Variables can be defined inline as well.
const ref = listProductCategoriesByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listProductCategoriesByBusinessRef(dataConnect, listProductCategoriesByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.productCategories);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.productCategories);
});
```

## ListProductsByBusiness
You can execute the `ListProductsByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listProductsByBusiness(vars: ListProductsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductsByBusinessData, ListProductsByBusinessVariables>;

interface ListProductsByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProductsByBusinessVariables): QueryRef<ListProductsByBusinessData, ListProductsByBusinessVariables>;
}
export const listProductsByBusinessRef: ListProductsByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listProductsByBusiness(dc: DataConnect, vars: ListProductsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListProductsByBusinessData, ListProductsByBusinessVariables>;

interface ListProductsByBusinessRef {
  ...
  (dc: DataConnect, vars: ListProductsByBusinessVariables): QueryRef<ListProductsByBusinessData, ListProductsByBusinessVariables>;
}
export const listProductsByBusinessRef: ListProductsByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listProductsByBusinessRef:
```typescript
const name = listProductsByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListProductsByBusiness` query requires an argument of type `ListProductsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListProductsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListProductsByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListProductsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListProductsByBusinessData {
  products: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    categoryId?: UUIDString | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    brand?: string | null;
    unit: string;
    productType: string;
    costPrice: number;
    sellingPrice: number;
    taxRate?: number | null;
    taxInclusive: boolean;
    hsnCode?: string | null;
    taxClassification: string;
    imageUrl?: string | null;
    variantsJson?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Product_Key)[];
}
```
### Using `ListProductsByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listProductsByBusiness, ListProductsByBusinessVariables } from '@dataconnect/generated';

// The `ListProductsByBusiness` query requires an argument of type `ListProductsByBusinessVariables`:
const listProductsByBusinessVars: ListProductsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listProductsByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listProductsByBusiness(listProductsByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listProductsByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listProductsByBusiness(dataConnect, listProductsByBusinessVars);

console.log(data.products);

// Or, you can use the `Promise` API.
listProductsByBusiness(listProductsByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.products);
});
```

### Using `ListProductsByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listProductsByBusinessRef, ListProductsByBusinessVariables } from '@dataconnect/generated';

// The `ListProductsByBusiness` query requires an argument of type `ListProductsByBusinessVariables`:
const listProductsByBusinessVars: ListProductsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listProductsByBusinessRef()` function to get a reference to the query.
const ref = listProductsByBusinessRef(listProductsByBusinessVars);
// Variables can be defined inline as well.
const ref = listProductsByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listProductsByBusinessRef(dataConnect, listProductsByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.products);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.products);
});
```

## GetProductById
You can execute the `GetProductById` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getProductById(vars: GetProductByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetProductByIdData, GetProductByIdVariables>;

interface GetProductByIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProductByIdVariables): QueryRef<GetProductByIdData, GetProductByIdVariables>;
}
export const getProductByIdRef: GetProductByIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getProductById(dc: DataConnect, vars: GetProductByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetProductByIdData, GetProductByIdVariables>;

interface GetProductByIdRef {
  ...
  (dc: DataConnect, vars: GetProductByIdVariables): QueryRef<GetProductByIdData, GetProductByIdVariables>;
}
export const getProductByIdRef: GetProductByIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getProductByIdRef:
```typescript
const name = getProductByIdRef.operationName;
console.log(name);
```

### Variables
The `GetProductById` query requires an argument of type `GetProductByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetProductByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetProductById` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetProductByIdData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetProductByIdData {
  product?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    categoryId?: UUIDString | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    brand?: string | null;
    unit: string;
    productType: string;
    costPrice: number;
    sellingPrice: number;
    taxRate?: number | null;
    taxInclusive: boolean;
    hsnCode?: string | null;
    taxClassification: string;
    imageUrl?: string | null;
    variantsJson?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Product_Key;
}
```
### Using `GetProductById`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getProductById, GetProductByIdVariables } from '@dataconnect/generated';

// The `GetProductById` query requires an argument of type `GetProductByIdVariables`:
const getProductByIdVars: GetProductByIdVariables = {
  id: ..., 
};

// Call the `getProductById()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getProductById(getProductByIdVars);
// Variables can be defined inline as well.
const { data } = await getProductById({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getProductById(dataConnect, getProductByIdVars);

console.log(data.product);

// Or, you can use the `Promise` API.
getProductById(getProductByIdVars).then((response) => {
  const data = response.data;
  console.log(data.product);
});
```

### Using `GetProductById`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getProductByIdRef, GetProductByIdVariables } from '@dataconnect/generated';

// The `GetProductById` query requires an argument of type `GetProductByIdVariables`:
const getProductByIdVars: GetProductByIdVariables = {
  id: ..., 
};

// Call the `getProductByIdRef()` function to get a reference to the query.
const ref = getProductByIdRef(getProductByIdVars);
// Variables can be defined inline as well.
const ref = getProductByIdRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getProductByIdRef(dataConnect, getProductByIdVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.product);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.product);
});
```

## ListSuppliersByBusiness
You can execute the `ListSuppliersByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listSuppliersByBusiness(vars: ListSuppliersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;

interface ListSuppliersByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListSuppliersByBusinessVariables): QueryRef<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
}
export const listSuppliersByBusinessRef: ListSuppliersByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listSuppliersByBusiness(dc: DataConnect, vars: ListSuppliersByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;

interface ListSuppliersByBusinessRef {
  ...
  (dc: DataConnect, vars: ListSuppliersByBusinessVariables): QueryRef<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
}
export const listSuppliersByBusinessRef: ListSuppliersByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listSuppliersByBusinessRef:
```typescript
const name = listSuppliersByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListSuppliersByBusiness` query requires an argument of type `ListSuppliersByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListSuppliersByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListSuppliersByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListSuppliersByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListSuppliersByBusinessData {
  suppliers: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    companyName: string;
    contactPerson?: string | null;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    taxIdentifier?: string | null;
    outstandingAmount: number;
    totalPurchases: number;
    totalPurchasedAmount: number;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Supplier_Key)[];
}
```
### Using `ListSuppliersByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listSuppliersByBusiness, ListSuppliersByBusinessVariables } from '@dataconnect/generated';

// The `ListSuppliersByBusiness` query requires an argument of type `ListSuppliersByBusinessVariables`:
const listSuppliersByBusinessVars: ListSuppliersByBusinessVariables = {
  businessId: ..., 
};

// Call the `listSuppliersByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listSuppliersByBusiness(listSuppliersByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listSuppliersByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listSuppliersByBusiness(dataConnect, listSuppliersByBusinessVars);

console.log(data.suppliers);

// Or, you can use the `Promise` API.
listSuppliersByBusiness(listSuppliersByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.suppliers);
});
```

### Using `ListSuppliersByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listSuppliersByBusinessRef, ListSuppliersByBusinessVariables } from '@dataconnect/generated';

// The `ListSuppliersByBusiness` query requires an argument of type `ListSuppliersByBusinessVariables`:
const listSuppliersByBusinessVars: ListSuppliersByBusinessVariables = {
  businessId: ..., 
};

// Call the `listSuppliersByBusinessRef()` function to get a reference to the query.
const ref = listSuppliersByBusinessRef(listSuppliersByBusinessVars);
// Variables can be defined inline as well.
const ref = listSuppliersByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listSuppliersByBusinessRef(dataConnect, listSuppliersByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.suppliers);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.suppliers);
});
```

## GetSupplierById
You can execute the `GetSupplierById` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getSupplierById(vars: GetSupplierByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetSupplierByIdData, GetSupplierByIdVariables>;

interface GetSupplierByIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetSupplierByIdVariables): QueryRef<GetSupplierByIdData, GetSupplierByIdVariables>;
}
export const getSupplierByIdRef: GetSupplierByIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getSupplierById(dc: DataConnect, vars: GetSupplierByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetSupplierByIdData, GetSupplierByIdVariables>;

interface GetSupplierByIdRef {
  ...
  (dc: DataConnect, vars: GetSupplierByIdVariables): QueryRef<GetSupplierByIdData, GetSupplierByIdVariables>;
}
export const getSupplierByIdRef: GetSupplierByIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getSupplierByIdRef:
```typescript
const name = getSupplierByIdRef.operationName;
console.log(name);
```

### Variables
The `GetSupplierById` query requires an argument of type `GetSupplierByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetSupplierByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetSupplierById` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetSupplierByIdData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetSupplierByIdData {
  supplier?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    companyName: string;
    contactPerson?: string | null;
    phone: string;
    email?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    taxIdentifier?: string | null;
    outstandingAmount: number;
    totalPurchases: number;
    totalPurchasedAmount: number;
    notes?: string | null;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Supplier_Key;
}
```
### Using `GetSupplierById`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getSupplierById, GetSupplierByIdVariables } from '@dataconnect/generated';

// The `GetSupplierById` query requires an argument of type `GetSupplierByIdVariables`:
const getSupplierByIdVars: GetSupplierByIdVariables = {
  id: ..., 
};

// Call the `getSupplierById()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getSupplierById(getSupplierByIdVars);
// Variables can be defined inline as well.
const { data } = await getSupplierById({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getSupplierById(dataConnect, getSupplierByIdVars);

console.log(data.supplier);

// Or, you can use the `Promise` API.
getSupplierById(getSupplierByIdVars).then((response) => {
  const data = response.data;
  console.log(data.supplier);
});
```

### Using `GetSupplierById`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getSupplierByIdRef, GetSupplierByIdVariables } from '@dataconnect/generated';

// The `GetSupplierById` query requires an argument of type `GetSupplierByIdVariables`:
const getSupplierByIdVars: GetSupplierByIdVariables = {
  id: ..., 
};

// Call the `getSupplierByIdRef()` function to get a reference to the query.
const ref = getSupplierByIdRef(getSupplierByIdVars);
// Variables can be defined inline as well.
const ref = getSupplierByIdRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getSupplierByIdRef(dataConnect, getSupplierByIdVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.supplier);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.supplier);
});
```

## ListGstRegistrationsByBusiness
You can execute the `ListGstRegistrationsByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listGstRegistrationsByBusiness(vars: ListGstRegistrationsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;

interface ListGstRegistrationsByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListGstRegistrationsByBusinessVariables): QueryRef<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
}
export const listGstRegistrationsByBusinessRef: ListGstRegistrationsByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listGstRegistrationsByBusiness(dc: DataConnect, vars: ListGstRegistrationsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;

interface ListGstRegistrationsByBusinessRef {
  ...
  (dc: DataConnect, vars: ListGstRegistrationsByBusinessVariables): QueryRef<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
}
export const listGstRegistrationsByBusinessRef: ListGstRegistrationsByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listGstRegistrationsByBusinessRef:
```typescript
const name = listGstRegistrationsByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListGstRegistrationsByBusiness` query requires an argument of type `ListGstRegistrationsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListGstRegistrationsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListGstRegistrationsByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListGstRegistrationsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListGstRegistrationsByBusinessData {
  gstRegistrations: ({
    id: UUIDString;
    businessId: UUIDString;
    gstin: string;
    legalName: string;
    registrationType: string;
    state: string;
    addressLine1: string;
    city?: string | null;
    postalCode?: string | null;
    isDefault: boolean;
    isActive: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & GstRegistration_Key)[];
}
```
### Using `ListGstRegistrationsByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listGstRegistrationsByBusiness, ListGstRegistrationsByBusinessVariables } from '@dataconnect/generated';

// The `ListGstRegistrationsByBusiness` query requires an argument of type `ListGstRegistrationsByBusinessVariables`:
const listGstRegistrationsByBusinessVars: ListGstRegistrationsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listGstRegistrationsByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listGstRegistrationsByBusiness(listGstRegistrationsByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listGstRegistrationsByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listGstRegistrationsByBusiness(dataConnect, listGstRegistrationsByBusinessVars);

console.log(data.gstRegistrations);

// Or, you can use the `Promise` API.
listGstRegistrationsByBusiness(listGstRegistrationsByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.gstRegistrations);
});
```

### Using `ListGstRegistrationsByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listGstRegistrationsByBusinessRef, ListGstRegistrationsByBusinessVariables } from '@dataconnect/generated';

// The `ListGstRegistrationsByBusiness` query requires an argument of type `ListGstRegistrationsByBusinessVariables`:
const listGstRegistrationsByBusinessVars: ListGstRegistrationsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listGstRegistrationsByBusinessRef()` function to get a reference to the query.
const ref = listGstRegistrationsByBusinessRef(listGstRegistrationsByBusinessVars);
// Variables can be defined inline as well.
const ref = listGstRegistrationsByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listGstRegistrationsByBusinessRef(dataConnect, listGstRegistrationsByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.gstRegistrations);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.gstRegistrations);
});
```

## ListSupportTickets
You can execute the `ListSupportTickets` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listSupportTickets(options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsData, undefined>;

interface ListSupportTicketsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListSupportTicketsData, undefined>;
}
export const listSupportTicketsRef: ListSupportTicketsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listSupportTickets(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsData, undefined>;

interface ListSupportTicketsRef {
  ...
  (dc: DataConnect): QueryRef<ListSupportTicketsData, undefined>;
}
export const listSupportTicketsRef: ListSupportTicketsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listSupportTicketsRef:
```typescript
const name = listSupportTicketsRef.operationName;
console.log(name);
```

### Variables
The `ListSupportTickets` query has no variables.
### Return Type
Recall that executing the `ListSupportTickets` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListSupportTicketsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListSupportTicketsData {
  supportTickets: ({
    id: UUIDString;
    ticketNumber: string;
    businessId: UUIDString;
    createdByUserId: UUIDString;
    subject: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    attachmentUrl?: string | null;
    lastMessageAt: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & SupportTicket_Key)[];
}
```
### Using `ListSupportTickets`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listSupportTickets } from '@dataconnect/generated';


// Call the `listSupportTickets()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listSupportTickets();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listSupportTickets(dataConnect);

console.log(data.supportTickets);

// Or, you can use the `Promise` API.
listSupportTickets().then((response) => {
  const data = response.data;
  console.log(data.supportTickets);
});
```

### Using `ListSupportTickets`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listSupportTicketsRef } from '@dataconnect/generated';


// Call the `listSupportTicketsRef()` function to get a reference to the query.
const ref = listSupportTicketsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listSupportTicketsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.supportTickets);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.supportTickets);
});
```

## ListSupportTicketsByBusiness
You can execute the `ListSupportTicketsByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listSupportTicketsByBusiness(vars: ListSupportTicketsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;

interface ListSupportTicketsByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListSupportTicketsByBusinessVariables): QueryRef<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
}
export const listSupportTicketsByBusinessRef: ListSupportTicketsByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listSupportTicketsByBusiness(dc: DataConnect, vars: ListSupportTicketsByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;

interface ListSupportTicketsByBusinessRef {
  ...
  (dc: DataConnect, vars: ListSupportTicketsByBusinessVariables): QueryRef<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
}
export const listSupportTicketsByBusinessRef: ListSupportTicketsByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listSupportTicketsByBusinessRef:
```typescript
const name = listSupportTicketsByBusinessRef.operationName;
console.log(name);
```

### Variables
The `ListSupportTicketsByBusiness` query requires an argument of type `ListSupportTicketsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListSupportTicketsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `ListSupportTicketsByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListSupportTicketsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListSupportTicketsByBusinessData {
  supportTickets: ({
    id: UUIDString;
    ticketNumber: string;
    businessId: UUIDString;
    createdByUserId: UUIDString;
    subject: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    attachmentUrl?: string | null;
    lastMessageAt: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & SupportTicket_Key)[];
}
```
### Using `ListSupportTicketsByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listSupportTicketsByBusiness, ListSupportTicketsByBusinessVariables } from '@dataconnect/generated';

// The `ListSupportTicketsByBusiness` query requires an argument of type `ListSupportTicketsByBusinessVariables`:
const listSupportTicketsByBusinessVars: ListSupportTicketsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listSupportTicketsByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listSupportTicketsByBusiness(listSupportTicketsByBusinessVars);
// Variables can be defined inline as well.
const { data } = await listSupportTicketsByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listSupportTicketsByBusiness(dataConnect, listSupportTicketsByBusinessVars);

console.log(data.supportTickets);

// Or, you can use the `Promise` API.
listSupportTicketsByBusiness(listSupportTicketsByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.supportTickets);
});
```

### Using `ListSupportTicketsByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listSupportTicketsByBusinessRef, ListSupportTicketsByBusinessVariables } from '@dataconnect/generated';

// The `ListSupportTicketsByBusiness` query requires an argument of type `ListSupportTicketsByBusinessVariables`:
const listSupportTicketsByBusinessVars: ListSupportTicketsByBusinessVariables = {
  businessId: ..., 
};

// Call the `listSupportTicketsByBusinessRef()` function to get a reference to the query.
const ref = listSupportTicketsByBusinessRef(listSupportTicketsByBusinessVars);
// Variables can be defined inline as well.
const ref = listSupportTicketsByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listSupportTicketsByBusinessRef(dataConnect, listSupportTicketsByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.supportTickets);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.supportTickets);
});
```

## ListSupportTicketMessages
You can execute the `ListSupportTicketMessages` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listSupportTicketMessages(vars: ListSupportTicketMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;

interface ListSupportTicketMessagesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListSupportTicketMessagesVariables): QueryRef<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
}
export const listSupportTicketMessagesRef: ListSupportTicketMessagesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listSupportTicketMessages(dc: DataConnect, vars: ListSupportTicketMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;

interface ListSupportTicketMessagesRef {
  ...
  (dc: DataConnect, vars: ListSupportTicketMessagesVariables): QueryRef<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
}
export const listSupportTicketMessagesRef: ListSupportTicketMessagesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listSupportTicketMessagesRef:
```typescript
const name = listSupportTicketMessagesRef.operationName;
console.log(name);
```

### Variables
The `ListSupportTicketMessages` query requires an argument of type `ListSupportTicketMessagesVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListSupportTicketMessagesVariables {
  ticketId: UUIDString;
}
```
### Return Type
Recall that executing the `ListSupportTicketMessages` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListSupportTicketMessagesData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListSupportTicketMessagesData {
  supportTicketMessages: ({
    id: UUIDString;
    ticketId: UUIDString;
    businessId: UUIDString;
    senderUserId: UUIDString;
    senderRole: string;
    message: string;
    isInternalNote: boolean;
    attachmentUrl?: string | null;
    createdAt: TimestampString;
  } & SupportTicketMessage_Key)[];
}
```
### Using `ListSupportTicketMessages`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listSupportTicketMessages, ListSupportTicketMessagesVariables } from '@dataconnect/generated';

// The `ListSupportTicketMessages` query requires an argument of type `ListSupportTicketMessagesVariables`:
const listSupportTicketMessagesVars: ListSupportTicketMessagesVariables = {
  ticketId: ..., 
};

// Call the `listSupportTicketMessages()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listSupportTicketMessages(listSupportTicketMessagesVars);
// Variables can be defined inline as well.
const { data } = await listSupportTicketMessages({ ticketId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listSupportTicketMessages(dataConnect, listSupportTicketMessagesVars);

console.log(data.supportTicketMessages);

// Or, you can use the `Promise` API.
listSupportTicketMessages(listSupportTicketMessagesVars).then((response) => {
  const data = response.data;
  console.log(data.supportTicketMessages);
});
```

### Using `ListSupportTicketMessages`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listSupportTicketMessagesRef, ListSupportTicketMessagesVariables } from '@dataconnect/generated';

// The `ListSupportTicketMessages` query requires an argument of type `ListSupportTicketMessagesVariables`:
const listSupportTicketMessagesVars: ListSupportTicketMessagesVariables = {
  ticketId: ..., 
};

// Call the `listSupportTicketMessagesRef()` function to get a reference to the query.
const ref = listSupportTicketMessagesRef(listSupportTicketMessagesVars);
// Variables can be defined inline as well.
const ref = listSupportTicketMessagesRef({ ticketId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listSupportTicketMessagesRef(dataConnect, listSupportTicketMessagesVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.supportTicketMessages);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.supportTicketMessages);
});
```

## ListPlatformAnnouncements
You can execute the `ListPlatformAnnouncements` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listPlatformAnnouncements(options?: ExecuteQueryOptions): QueryPromise<ListPlatformAnnouncementsData, undefined>;

interface ListPlatformAnnouncementsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListPlatformAnnouncementsData, undefined>;
}
export const listPlatformAnnouncementsRef: ListPlatformAnnouncementsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listPlatformAnnouncements(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListPlatformAnnouncementsData, undefined>;

interface ListPlatformAnnouncementsRef {
  ...
  (dc: DataConnect): QueryRef<ListPlatformAnnouncementsData, undefined>;
}
export const listPlatformAnnouncementsRef: ListPlatformAnnouncementsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listPlatformAnnouncementsRef:
```typescript
const name = listPlatformAnnouncementsRef.operationName;
console.log(name);
```

### Variables
The `ListPlatformAnnouncements` query has no variables.
### Return Type
Recall that executing the `ListPlatformAnnouncements` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListPlatformAnnouncementsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListPlatformAnnouncementsData {
  platformAnnouncements: ({
    id: UUIDString;
    title: string;
    message: string;
    announcementType: string;
    targetAudience: string;
    targetBusinessIdsJson?: string | null;
    targetPlanCode?: string | null;
    isDismissible: boolean;
    status: string;
    startsAt?: TimestampString | null;
    endsAt?: TimestampString | null;
    createdByUserId: UUIDString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & PlatformAnnouncement_Key)[];
}
```
### Using `ListPlatformAnnouncements`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listPlatformAnnouncements } from '@dataconnect/generated';


// Call the `listPlatformAnnouncements()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listPlatformAnnouncements();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listPlatformAnnouncements(dataConnect);

console.log(data.platformAnnouncements);

// Or, you can use the `Promise` API.
listPlatformAnnouncements().then((response) => {
  const data = response.data;
  console.log(data.platformAnnouncements);
});
```

### Using `ListPlatformAnnouncements`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listPlatformAnnouncementsRef } from '@dataconnect/generated';


// Call the `listPlatformAnnouncementsRef()` function to get a reference to the query.
const ref = listPlatformAnnouncementsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listPlatformAnnouncementsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.platformAnnouncements);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.platformAnnouncements);
});
```

## ListAnnouncementDismissalsForUser
You can execute the `ListAnnouncementDismissalsForUser` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listAnnouncementDismissalsForUser(vars: ListAnnouncementDismissalsForUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;

interface ListAnnouncementDismissalsForUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListAnnouncementDismissalsForUserVariables): QueryRef<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
}
export const listAnnouncementDismissalsForUserRef: ListAnnouncementDismissalsForUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listAnnouncementDismissalsForUser(dc: DataConnect, vars: ListAnnouncementDismissalsForUserVariables, options?: ExecuteQueryOptions): QueryPromise<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;

interface ListAnnouncementDismissalsForUserRef {
  ...
  (dc: DataConnect, vars: ListAnnouncementDismissalsForUserVariables): QueryRef<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
}
export const listAnnouncementDismissalsForUserRef: ListAnnouncementDismissalsForUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listAnnouncementDismissalsForUserRef:
```typescript
const name = listAnnouncementDismissalsForUserRef.operationName;
console.log(name);
```

### Variables
The `ListAnnouncementDismissalsForUser` query requires an argument of type `ListAnnouncementDismissalsForUserVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListAnnouncementDismissalsForUserVariables {
  businessId: UUIDString;
  userId: UUIDString;
}
```
### Return Type
Recall that executing the `ListAnnouncementDismissalsForUser` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListAnnouncementDismissalsForUserData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListAnnouncementDismissalsForUserData {
  announcementDismissals: ({
    id: UUIDString;
    announcementId: UUIDString;
    userId: UUIDString;
    businessId: UUIDString;
    dismissedAt: TimestampString;
  } & AnnouncementDismissal_Key)[];
}
```
### Using `ListAnnouncementDismissalsForUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listAnnouncementDismissalsForUser, ListAnnouncementDismissalsForUserVariables } from '@dataconnect/generated';

// The `ListAnnouncementDismissalsForUser` query requires an argument of type `ListAnnouncementDismissalsForUserVariables`:
const listAnnouncementDismissalsForUserVars: ListAnnouncementDismissalsForUserVariables = {
  businessId: ..., 
  userId: ..., 
};

// Call the `listAnnouncementDismissalsForUser()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listAnnouncementDismissalsForUser(listAnnouncementDismissalsForUserVars);
// Variables can be defined inline as well.
const { data } = await listAnnouncementDismissalsForUser({ businessId: ..., userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listAnnouncementDismissalsForUser(dataConnect, listAnnouncementDismissalsForUserVars);

console.log(data.announcementDismissals);

// Or, you can use the `Promise` API.
listAnnouncementDismissalsForUser(listAnnouncementDismissalsForUserVars).then((response) => {
  const data = response.data;
  console.log(data.announcementDismissals);
});
```

### Using `ListAnnouncementDismissalsForUser`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listAnnouncementDismissalsForUserRef, ListAnnouncementDismissalsForUserVariables } from '@dataconnect/generated';

// The `ListAnnouncementDismissalsForUser` query requires an argument of type `ListAnnouncementDismissalsForUserVariables`:
const listAnnouncementDismissalsForUserVars: ListAnnouncementDismissalsForUserVariables = {
  businessId: ..., 
  userId: ..., 
};

// Call the `listAnnouncementDismissalsForUserRef()` function to get a reference to the query.
const ref = listAnnouncementDismissalsForUserRef(listAnnouncementDismissalsForUserVars);
// Variables can be defined inline as well.
const ref = listAnnouncementDismissalsForUserRef({ businessId: ..., userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listAnnouncementDismissalsForUserRef(dataConnect, listAnnouncementDismissalsForUserVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.announcementDismissals);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.announcementDismissals);
});
```

## GetOnlineShopByBusiness
You can execute the `GetOnlineShopByBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getOnlineShopByBusiness(vars: GetOnlineShopByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineShopByBusinessData, GetOnlineShopByBusinessVariables>;

interface GetOnlineShopByBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetOnlineShopByBusinessVariables): QueryRef<GetOnlineShopByBusinessData, GetOnlineShopByBusinessVariables>;
}
export const getOnlineShopByBusinessRef: GetOnlineShopByBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getOnlineShopByBusiness(dc: DataConnect, vars: GetOnlineShopByBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineShopByBusinessData, GetOnlineShopByBusinessVariables>;

interface GetOnlineShopByBusinessRef {
  ...
  (dc: DataConnect, vars: GetOnlineShopByBusinessVariables): QueryRef<GetOnlineShopByBusinessData, GetOnlineShopByBusinessVariables>;
}
export const getOnlineShopByBusinessRef: GetOnlineShopByBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getOnlineShopByBusinessRef:
```typescript
const name = getOnlineShopByBusinessRef.operationName;
console.log(name);
```

### Variables
The `GetOnlineShopByBusiness` query requires an argument of type `GetOnlineShopByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetOnlineShopByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `GetOnlineShopByBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetOnlineShopByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetOnlineShopByBusinessData {
  onlineShops: ({
    id: UUIDString;
    businessId: UUIDString;
    slug: string;
    shopName: string;
    isEnabled: boolean;
    isPublished: boolean;
    fulfillmentBranchId: UUIDString;
    logoUrl?: string | null;
    bannerUrl?: string | null;
    deliveryConfigJson?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    fulfillmentBranch: {
      id: UUIDString;
      code: string;
      name: string;
      addressLine1: string;
      city: string;
      state: string;
      postalCode: string;
      phone?: string | null;
      email?: string | null;
    } & Branch_Key;
  } & OnlineShop_Key)[];
}
```
### Using `GetOnlineShopByBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getOnlineShopByBusiness, GetOnlineShopByBusinessVariables } from '@dataconnect/generated';

// The `GetOnlineShopByBusiness` query requires an argument of type `GetOnlineShopByBusinessVariables`:
const getOnlineShopByBusinessVars: GetOnlineShopByBusinessVariables = {
  businessId: ..., 
};

// Call the `getOnlineShopByBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getOnlineShopByBusiness(getOnlineShopByBusinessVars);
// Variables can be defined inline as well.
const { data } = await getOnlineShopByBusiness({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getOnlineShopByBusiness(dataConnect, getOnlineShopByBusinessVars);

console.log(data.onlineShops);

// Or, you can use the `Promise` API.
getOnlineShopByBusiness(getOnlineShopByBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.onlineShops);
});
```

### Using `GetOnlineShopByBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getOnlineShopByBusinessRef, GetOnlineShopByBusinessVariables } from '@dataconnect/generated';

// The `GetOnlineShopByBusiness` query requires an argument of type `GetOnlineShopByBusinessVariables`:
const getOnlineShopByBusinessVars: GetOnlineShopByBusinessVariables = {
  businessId: ..., 
};

// Call the `getOnlineShopByBusinessRef()` function to get a reference to the query.
const ref = getOnlineShopByBusinessRef(getOnlineShopByBusinessVars);
// Variables can be defined inline as well.
const ref = getOnlineShopByBusinessRef({ businessId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getOnlineShopByBusinessRef(dataConnect, getOnlineShopByBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.onlineShops);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.onlineShops);
});
```

## GetOnlineShopBySlug
You can execute the `GetOnlineShopBySlug` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getOnlineShopBySlug(vars: GetOnlineShopBySlugVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineShopBySlugData, GetOnlineShopBySlugVariables>;

interface GetOnlineShopBySlugRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetOnlineShopBySlugVariables): QueryRef<GetOnlineShopBySlugData, GetOnlineShopBySlugVariables>;
}
export const getOnlineShopBySlugRef: GetOnlineShopBySlugRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getOnlineShopBySlug(dc: DataConnect, vars: GetOnlineShopBySlugVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineShopBySlugData, GetOnlineShopBySlugVariables>;

interface GetOnlineShopBySlugRef {
  ...
  (dc: DataConnect, vars: GetOnlineShopBySlugVariables): QueryRef<GetOnlineShopBySlugData, GetOnlineShopBySlugVariables>;
}
export const getOnlineShopBySlugRef: GetOnlineShopBySlugRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getOnlineShopBySlugRef:
```typescript
const name = getOnlineShopBySlugRef.operationName;
console.log(name);
```

### Variables
The `GetOnlineShopBySlug` query requires an argument of type `GetOnlineShopBySlugVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetOnlineShopBySlugVariables {
  slug: string;
}
```
### Return Type
Recall that executing the `GetOnlineShopBySlug` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetOnlineShopBySlugData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetOnlineShopBySlugData {
  onlineShops: ({
    id: UUIDString;
    businessId: UUIDString;
    slug: string;
    shopName: string;
    isEnabled: boolean;
    isPublished: boolean;
    fulfillmentBranchId: UUIDString;
    logoUrl?: string | null;
    bannerUrl?: string | null;
    deliveryConfigJson?: string | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    business: {
      id: UUIDString;
      name: string;
      slug: string;
      logoUrl?: string | null;
      email: string;
      phone?: string | null;
      addressLine1?: string | null;
      city?: string | null;
      state?: string | null;
      postalCode?: string | null;
      currency: string;
      taxIdentifier?: string | null;
    } & Business_Key;
    fulfillmentBranch: {
      id: UUIDString;
      code: string;
      name: string;
      addressLine1: string;
      city: string;
      state: string;
      postalCode: string;
      phone?: string | null;
      email?: string | null;
    } & Branch_Key;
  } & OnlineShop_Key)[];
}
```
### Using `GetOnlineShopBySlug`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getOnlineShopBySlug, GetOnlineShopBySlugVariables } from '@dataconnect/generated';

// The `GetOnlineShopBySlug` query requires an argument of type `GetOnlineShopBySlugVariables`:
const getOnlineShopBySlugVars: GetOnlineShopBySlugVariables = {
  slug: ..., 
};

// Call the `getOnlineShopBySlug()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getOnlineShopBySlug(getOnlineShopBySlugVars);
// Variables can be defined inline as well.
const { data } = await getOnlineShopBySlug({ slug: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getOnlineShopBySlug(dataConnect, getOnlineShopBySlugVars);

console.log(data.onlineShops);

// Or, you can use the `Promise` API.
getOnlineShopBySlug(getOnlineShopBySlugVars).then((response) => {
  const data = response.data;
  console.log(data.onlineShops);
});
```

### Using `GetOnlineShopBySlug`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getOnlineShopBySlugRef, GetOnlineShopBySlugVariables } from '@dataconnect/generated';

// The `GetOnlineShopBySlug` query requires an argument of type `GetOnlineShopBySlugVariables`:
const getOnlineShopBySlugVars: GetOnlineShopBySlugVariables = {
  slug: ..., 
};

// Call the `getOnlineShopBySlugRef()` function to get a reference to the query.
const ref = getOnlineShopBySlugRef(getOnlineShopBySlugVars);
// Variables can be defined inline as well.
const ref = getOnlineShopBySlugRef({ slug: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getOnlineShopBySlugRef(dataConnect, getOnlineShopBySlugVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.onlineShops);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.onlineShops);
});
```

## ListPublishedProductsForShop
You can execute the `ListPublishedProductsForShop` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listPublishedProductsForShop(vars: ListPublishedProductsForShopVariables, options?: ExecuteQueryOptions): QueryPromise<ListPublishedProductsForShopData, ListPublishedProductsForShopVariables>;

interface ListPublishedProductsForShopRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListPublishedProductsForShopVariables): QueryRef<ListPublishedProductsForShopData, ListPublishedProductsForShopVariables>;
}
export const listPublishedProductsForShopRef: ListPublishedProductsForShopRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listPublishedProductsForShop(dc: DataConnect, vars: ListPublishedProductsForShopVariables, options?: ExecuteQueryOptions): QueryPromise<ListPublishedProductsForShopData, ListPublishedProductsForShopVariables>;

interface ListPublishedProductsForShopRef {
  ...
  (dc: DataConnect, vars: ListPublishedProductsForShopVariables): QueryRef<ListPublishedProductsForShopData, ListPublishedProductsForShopVariables>;
}
export const listPublishedProductsForShopRef: ListPublishedProductsForShopRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listPublishedProductsForShopRef:
```typescript
const name = listPublishedProductsForShopRef.operationName;
console.log(name);
```

### Variables
The `ListPublishedProductsForShop` query requires an argument of type `ListPublishedProductsForShopVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListPublishedProductsForShopVariables {
  businessId: UUIDString;
  categoryId?: UUIDString | null;
}
```
### Return Type
Recall that executing the `ListPublishedProductsForShop` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListPublishedProductsForShopData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListPublishedProductsForShopData {
  products: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    categoryId?: UUIDString | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    brand?: string | null;
    unit: string;
    productType: string;
    sellingPrice: number;
    taxRate?: number | null;
    taxInclusive: boolean;
    hsnCode?: string | null;
    taxClassification: string;
    imageUrl?: string | null;
    variantsJson?: string | null;
    isActive: boolean;
    isPublished: boolean;
    publishedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    category?: {
      id: UUIDString;
      name: string;
    } & ProductCategory_Key;
  } & Product_Key)[];
}
```
### Using `ListPublishedProductsForShop`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listPublishedProductsForShop, ListPublishedProductsForShopVariables } from '@dataconnect/generated';

// The `ListPublishedProductsForShop` query requires an argument of type `ListPublishedProductsForShopVariables`:
const listPublishedProductsForShopVars: ListPublishedProductsForShopVariables = {
  businessId: ..., 
  categoryId: ..., // optional
};

// Call the `listPublishedProductsForShop()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listPublishedProductsForShop(listPublishedProductsForShopVars);
// Variables can be defined inline as well.
const { data } = await listPublishedProductsForShop({ businessId: ..., categoryId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listPublishedProductsForShop(dataConnect, listPublishedProductsForShopVars);

console.log(data.products);

// Or, you can use the `Promise` API.
listPublishedProductsForShop(listPublishedProductsForShopVars).then((response) => {
  const data = response.data;
  console.log(data.products);
});
```

### Using `ListPublishedProductsForShop`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listPublishedProductsForShopRef, ListPublishedProductsForShopVariables } from '@dataconnect/generated';

// The `ListPublishedProductsForShop` query requires an argument of type `ListPublishedProductsForShopVariables`:
const listPublishedProductsForShopVars: ListPublishedProductsForShopVariables = {
  businessId: ..., 
  categoryId: ..., // optional
};

// Call the `listPublishedProductsForShopRef()` function to get a reference to the query.
const ref = listPublishedProductsForShopRef(listPublishedProductsForShopVars);
// Variables can be defined inline as well.
const ref = listPublishedProductsForShopRef({ businessId: ..., categoryId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listPublishedProductsForShopRef(dataConnect, listPublishedProductsForShopVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.products);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.products);
});
```

## GetPublishedProductById
You can execute the `GetPublishedProductById` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getPublishedProductById(vars: GetPublishedProductByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetPublishedProductByIdData, GetPublishedProductByIdVariables>;

interface GetPublishedProductByIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPublishedProductByIdVariables): QueryRef<GetPublishedProductByIdData, GetPublishedProductByIdVariables>;
}
export const getPublishedProductByIdRef: GetPublishedProductByIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getPublishedProductById(dc: DataConnect, vars: GetPublishedProductByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetPublishedProductByIdData, GetPublishedProductByIdVariables>;

interface GetPublishedProductByIdRef {
  ...
  (dc: DataConnect, vars: GetPublishedProductByIdVariables): QueryRef<GetPublishedProductByIdData, GetPublishedProductByIdVariables>;
}
export const getPublishedProductByIdRef: GetPublishedProductByIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getPublishedProductByIdRef:
```typescript
const name = getPublishedProductByIdRef.operationName;
console.log(name);
```

### Variables
The `GetPublishedProductById` query requires an argument of type `GetPublishedProductByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetPublishedProductByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetPublishedProductById` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetPublishedProductByIdData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetPublishedProductByIdData {
  product?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId?: UUIDString | null;
    categoryId?: UUIDString | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    brand?: string | null;
    unit: string;
    productType: string;
    sellingPrice: number;
    taxRate?: number | null;
    taxInclusive: boolean;
    hsnCode?: string | null;
    taxClassification: string;
    imageUrl?: string | null;
    variantsJson?: string | null;
    isActive: boolean;
    isPublished: boolean;
    publishedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    category?: {
      id: UUIDString;
      name: string;
    } & ProductCategory_Key;
  } & Product_Key;
}
```
### Using `GetPublishedProductById`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getPublishedProductById, GetPublishedProductByIdVariables } from '@dataconnect/generated';

// The `GetPublishedProductById` query requires an argument of type `GetPublishedProductByIdVariables`:
const getPublishedProductByIdVars: GetPublishedProductByIdVariables = {
  id: ..., 
};

// Call the `getPublishedProductById()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getPublishedProductById(getPublishedProductByIdVars);
// Variables can be defined inline as well.
const { data } = await getPublishedProductById({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getPublishedProductById(dataConnect, getPublishedProductByIdVars);

console.log(data.product);

// Or, you can use the `Promise` API.
getPublishedProductById(getPublishedProductByIdVars).then((response) => {
  const data = response.data;
  console.log(data.product);
});
```

### Using `GetPublishedProductById`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getPublishedProductByIdRef, GetPublishedProductByIdVariables } from '@dataconnect/generated';

// The `GetPublishedProductById` query requires an argument of type `GetPublishedProductByIdVariables`:
const getPublishedProductByIdVars: GetPublishedProductByIdVariables = {
  id: ..., 
};

// Call the `getPublishedProductByIdRef()` function to get a reference to the query.
const ref = getPublishedProductByIdRef(getPublishedProductByIdVars);
// Variables can be defined inline as well.
const ref = getPublishedProductByIdRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getPublishedProductByIdRef(dataConnect, getPublishedProductByIdVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.product);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.product);
});
```

## GetInventoryForShop
You can execute the `GetInventoryForShop` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getInventoryForShop(vars: GetInventoryForShopVariables, options?: ExecuteQueryOptions): QueryPromise<GetInventoryForShopData, GetInventoryForShopVariables>;

interface GetInventoryForShopRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetInventoryForShopVariables): QueryRef<GetInventoryForShopData, GetInventoryForShopVariables>;
}
export const getInventoryForShopRef: GetInventoryForShopRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getInventoryForShop(dc: DataConnect, vars: GetInventoryForShopVariables, options?: ExecuteQueryOptions): QueryPromise<GetInventoryForShopData, GetInventoryForShopVariables>;

interface GetInventoryForShopRef {
  ...
  (dc: DataConnect, vars: GetInventoryForShopVariables): QueryRef<GetInventoryForShopData, GetInventoryForShopVariables>;
}
export const getInventoryForShopRef: GetInventoryForShopRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getInventoryForShopRef:
```typescript
const name = getInventoryForShopRef.operationName;
console.log(name);
```

### Variables
The `GetInventoryForShop` query requires an argument of type `GetInventoryForShopVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetInventoryForShopVariables {
  businessId: UUIDString;
  branchId: UUIDString;
}
```
### Return Type
Recall that executing the `GetInventoryForShop` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetInventoryForShopData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetInventoryForShopData {
  inventoryItems: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId: UUIDString;
    productId: UUIDString;
    quantityOnHand: number;
    reservedQuantity: number;
    reorderLevel: number;
    product: {
      id: UUIDString;
      name: string;
      sku: string;
      sellingPrice: number;
      isPublished: boolean;
    } & Product_Key;
  } & InventoryItem_Key)[];
}
```
### Using `GetInventoryForShop`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getInventoryForShop, GetInventoryForShopVariables } from '@dataconnect/generated';

// The `GetInventoryForShop` query requires an argument of type `GetInventoryForShopVariables`:
const getInventoryForShopVars: GetInventoryForShopVariables = {
  businessId: ..., 
  branchId: ..., 
};

// Call the `getInventoryForShop()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getInventoryForShop(getInventoryForShopVars);
// Variables can be defined inline as well.
const { data } = await getInventoryForShop({ businessId: ..., branchId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getInventoryForShop(dataConnect, getInventoryForShopVars);

console.log(data.inventoryItems);

// Or, you can use the `Promise` API.
getInventoryForShop(getInventoryForShopVars).then((response) => {
  const data = response.data;
  console.log(data.inventoryItems);
});
```

### Using `GetInventoryForShop`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getInventoryForShopRef, GetInventoryForShopVariables } from '@dataconnect/generated';

// The `GetInventoryForShop` query requires an argument of type `GetInventoryForShopVariables`:
const getInventoryForShopVars: GetInventoryForShopVariables = {
  businessId: ..., 
  branchId: ..., 
};

// Call the `getInventoryForShopRef()` function to get a reference to the query.
const ref = getInventoryForShopRef(getInventoryForShopVars);
// Variables can be defined inline as well.
const ref = getInventoryForShopRef({ businessId: ..., branchId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getInventoryForShopRef(dataConnect, getInventoryForShopVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.inventoryItems);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.inventoryItems);
});
```

## GetOnlineOrdersForBusiness
You can execute the `GetOnlineOrdersForBusiness` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getOnlineOrdersForBusiness(vars: GetOnlineOrdersForBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineOrdersForBusinessData, GetOnlineOrdersForBusinessVariables>;

interface GetOnlineOrdersForBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetOnlineOrdersForBusinessVariables): QueryRef<GetOnlineOrdersForBusinessData, GetOnlineOrdersForBusinessVariables>;
}
export const getOnlineOrdersForBusinessRef: GetOnlineOrdersForBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getOnlineOrdersForBusiness(dc: DataConnect, vars: GetOnlineOrdersForBusinessVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineOrdersForBusinessData, GetOnlineOrdersForBusinessVariables>;

interface GetOnlineOrdersForBusinessRef {
  ...
  (dc: DataConnect, vars: GetOnlineOrdersForBusinessVariables): QueryRef<GetOnlineOrdersForBusinessData, GetOnlineOrdersForBusinessVariables>;
}
export const getOnlineOrdersForBusinessRef: GetOnlineOrdersForBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getOnlineOrdersForBusinessRef:
```typescript
const name = getOnlineOrdersForBusinessRef.operationName;
console.log(name);
```

### Variables
The `GetOnlineOrdersForBusiness` query requires an argument of type `GetOnlineOrdersForBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetOnlineOrdersForBusinessVariables {
  businessId: UUIDString;
  status?: string | null;
}
```
### Return Type
Recall that executing the `GetOnlineOrdersForBusiness` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetOnlineOrdersForBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetOnlineOrdersForBusinessData {
  saleOrders: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId: UUIDString;
    customerId?: UUIDString | null;
    saleNumber: string;
    invoiceNumber: string;
    idempotencyKey: string;
    customerName?: string | null;
    status: string;
    paymentStatus: string;
    fulfillmentStatus?: string | null;
    subtotalAmount: number;
    discountAmount: number;
    taxAmount: number;
    totalAmount: number;
    paidAmount: number;
    customerPhone?: string | null;
    customerEmail?: string | null;
    shippingAddressJson?: string | null;
    transactionType: string;
    soldAt: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    customer?: {
      id: UUIDString;
      fullName: string;
      phone: string;
      email?: string | null;
    } & Customer_Key;
    branch: {
      id: UUIDString;
      code: string;
      name: string;
    } & Branch_Key;
    saleItems_on_saleOrder: ({
      id: UUIDString;
      productId: UUIDString;
      quantity: number;
      unitPrice: number;
      discountAmount: number;
      lineTotal: number;
      product: {
        id: UUIDString;
        name: string;
        sku: string;
        imageUrl?: string | null;
      } & Product_Key;
    } & SaleItem_Key)[];
    salePayments_on_saleOrder: ({
      id: UUIDString;
      amount: number;
      paymentMethod: string;
      referenceNumber?: string | null;
      paidAt: TimestampString;
    } & SalePayment_Key)[];
  } & SaleOrder_Key)[];
}
```
### Using `GetOnlineOrdersForBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getOnlineOrdersForBusiness, GetOnlineOrdersForBusinessVariables } from '@dataconnect/generated';

// The `GetOnlineOrdersForBusiness` query requires an argument of type `GetOnlineOrdersForBusinessVariables`:
const getOnlineOrdersForBusinessVars: GetOnlineOrdersForBusinessVariables = {
  businessId: ..., 
  status: ..., // optional
};

// Call the `getOnlineOrdersForBusiness()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getOnlineOrdersForBusiness(getOnlineOrdersForBusinessVars);
// Variables can be defined inline as well.
const { data } = await getOnlineOrdersForBusiness({ businessId: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getOnlineOrdersForBusiness(dataConnect, getOnlineOrdersForBusinessVars);

console.log(data.saleOrders);

// Or, you can use the `Promise` API.
getOnlineOrdersForBusiness(getOnlineOrdersForBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.saleOrders);
});
```

### Using `GetOnlineOrdersForBusiness`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getOnlineOrdersForBusinessRef, GetOnlineOrdersForBusinessVariables } from '@dataconnect/generated';

// The `GetOnlineOrdersForBusiness` query requires an argument of type `GetOnlineOrdersForBusinessVariables`:
const getOnlineOrdersForBusinessVars: GetOnlineOrdersForBusinessVariables = {
  businessId: ..., 
  status: ..., // optional
};

// Call the `getOnlineOrdersForBusinessRef()` function to get a reference to the query.
const ref = getOnlineOrdersForBusinessRef(getOnlineOrdersForBusinessVars);
// Variables can be defined inline as well.
const ref = getOnlineOrdersForBusinessRef({ businessId: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getOnlineOrdersForBusinessRef(dataConnect, getOnlineOrdersForBusinessVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.saleOrders);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.saleOrders);
});
```

## GetOnlineOrderById
You can execute the `GetOnlineOrderById` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getOnlineOrderById(vars: GetOnlineOrderByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineOrderByIdData, GetOnlineOrderByIdVariables>;

interface GetOnlineOrderByIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetOnlineOrderByIdVariables): QueryRef<GetOnlineOrderByIdData, GetOnlineOrderByIdVariables>;
}
export const getOnlineOrderByIdRef: GetOnlineOrderByIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getOnlineOrderById(dc: DataConnect, vars: GetOnlineOrderByIdVariables, options?: ExecuteQueryOptions): QueryPromise<GetOnlineOrderByIdData, GetOnlineOrderByIdVariables>;

interface GetOnlineOrderByIdRef {
  ...
  (dc: DataConnect, vars: GetOnlineOrderByIdVariables): QueryRef<GetOnlineOrderByIdData, GetOnlineOrderByIdVariables>;
}
export const getOnlineOrderByIdRef: GetOnlineOrderByIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getOnlineOrderByIdRef:
```typescript
const name = getOnlineOrderByIdRef.operationName;
console.log(name);
```

### Variables
The `GetOnlineOrderById` query requires an argument of type `GetOnlineOrderByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetOnlineOrderByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetOnlineOrderById` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetOnlineOrderByIdData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetOnlineOrderByIdData {
  saleOrder?: {
    id: UUIDString;
    businessId: UUIDString;
    branchId: UUIDString;
    customerId?: UUIDString | null;
    saleNumber: string;
    invoiceNumber: string;
    idempotencyKey: string;
    customerName?: string | null;
    status: string;
    paymentStatus: string;
    fulfillmentStatus?: string | null;
    subtotalAmount: number;
    discountAmount: number;
    taxAmount: number;
    totalAmount: number;
    paidAmount: number;
    customerPhone?: string | null;
    customerEmail?: string | null;
    shippingAddressJson?: string | null;
    transactionType: string;
    soldAt: TimestampString;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    customer?: {
      id: UUIDString;
      fullName: string;
      phone: string;
      email?: string | null;
    } & Customer_Key;
    branch: {
      id: UUIDString;
      code: string;
      name: string;
    } & Branch_Key;
    saleItems_on_saleOrder: ({
      id: UUIDString;
      productId: UUIDString;
      quantity: number;
      unitPrice: number;
      discountAmount: number;
      lineTotal: number;
      product: {
        id: UUIDString;
        name: string;
        sku: string;
        imageUrl?: string | null;
      } & Product_Key;
    } & SaleItem_Key)[];
    salePayments_on_saleOrder: ({
      id: UUIDString;
      amount: number;
      paymentMethod: string;
      referenceNumber?: string | null;
      paidAt: TimestampString;
    } & SalePayment_Key)[];
  } & SaleOrder_Key;
}
```
### Using `GetOnlineOrderById`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getOnlineOrderById, GetOnlineOrderByIdVariables } from '@dataconnect/generated';

// The `GetOnlineOrderById` query requires an argument of type `GetOnlineOrderByIdVariables`:
const getOnlineOrderByIdVars: GetOnlineOrderByIdVariables = {
  id: ..., 
};

// Call the `getOnlineOrderById()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getOnlineOrderById(getOnlineOrderByIdVars);
// Variables can be defined inline as well.
const { data } = await getOnlineOrderById({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getOnlineOrderById(dataConnect, getOnlineOrderByIdVars);

console.log(data.saleOrder);

// Or, you can use the `Promise` API.
getOnlineOrderById(getOnlineOrderByIdVars).then((response) => {
  const data = response.data;
  console.log(data.saleOrder);
});
```

### Using `GetOnlineOrderById`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getOnlineOrderByIdRef, GetOnlineOrderByIdVariables } from '@dataconnect/generated';

// The `GetOnlineOrderById` query requires an argument of type `GetOnlineOrderByIdVariables`:
const getOnlineOrderByIdVars: GetOnlineOrderByIdVariables = {
  id: ..., 
};

// Call the `getOnlineOrderByIdRef()` function to get a reference to the query.
const ref = getOnlineOrderByIdRef(getOnlineOrderByIdVars);
// Variables can be defined inline as well.
const ref = getOnlineOrderByIdRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getOnlineOrderByIdRef(dataConnect, getOnlineOrderByIdVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.saleOrder);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.saleOrder);
});
```

## GetInventoryReservationsForOrder
You can execute the `GetInventoryReservationsForOrder` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getInventoryReservationsForOrder(vars: GetInventoryReservationsForOrderVariables, options?: ExecuteQueryOptions): QueryPromise<GetInventoryReservationsForOrderData, GetInventoryReservationsForOrderVariables>;

interface GetInventoryReservationsForOrderRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetInventoryReservationsForOrderVariables): QueryRef<GetInventoryReservationsForOrderData, GetInventoryReservationsForOrderVariables>;
}
export const getInventoryReservationsForOrderRef: GetInventoryReservationsForOrderRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getInventoryReservationsForOrder(dc: DataConnect, vars: GetInventoryReservationsForOrderVariables, options?: ExecuteQueryOptions): QueryPromise<GetInventoryReservationsForOrderData, GetInventoryReservationsForOrderVariables>;

interface GetInventoryReservationsForOrderRef {
  ...
  (dc: DataConnect, vars: GetInventoryReservationsForOrderVariables): QueryRef<GetInventoryReservationsForOrderData, GetInventoryReservationsForOrderVariables>;
}
export const getInventoryReservationsForOrderRef: GetInventoryReservationsForOrderRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getInventoryReservationsForOrderRef:
```typescript
const name = getInventoryReservationsForOrderRef.operationName;
console.log(name);
```

### Variables
The `GetInventoryReservationsForOrder` query requires an argument of type `GetInventoryReservationsForOrderVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetInventoryReservationsForOrderVariables {
  saleOrderId: UUIDString;
}
```
### Return Type
Recall that executing the `GetInventoryReservationsForOrder` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetInventoryReservationsForOrderData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetInventoryReservationsForOrderData {
  inventoryReservations: ({
    id: UUIDString;
    businessId: UUIDString;
    branchId: UUIDString;
    productId: UUIDString;
    saleOrderId: UUIDString;
    saleItemId: UUIDString;
    quantity: number;
    status: string;
    expiresAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    product: {
      id: UUIDString;
      name: string;
      sku: string;
    } & Product_Key;
  } & InventoryReservation_Key)[];
}
```
### Using `GetInventoryReservationsForOrder`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getInventoryReservationsForOrder, GetInventoryReservationsForOrderVariables } from '@dataconnect/generated';

// The `GetInventoryReservationsForOrder` query requires an argument of type `GetInventoryReservationsForOrderVariables`:
const getInventoryReservationsForOrderVars: GetInventoryReservationsForOrderVariables = {
  saleOrderId: ..., 
};

// Call the `getInventoryReservationsForOrder()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getInventoryReservationsForOrder(getInventoryReservationsForOrderVars);
// Variables can be defined inline as well.
const { data } = await getInventoryReservationsForOrder({ saleOrderId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getInventoryReservationsForOrder(dataConnect, getInventoryReservationsForOrderVars);

console.log(data.inventoryReservations);

// Or, you can use the `Promise` API.
getInventoryReservationsForOrder(getInventoryReservationsForOrderVars).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservations);
});
```

### Using `GetInventoryReservationsForOrder`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getInventoryReservationsForOrderRef, GetInventoryReservationsForOrderVariables } from '@dataconnect/generated';

// The `GetInventoryReservationsForOrder` query requires an argument of type `GetInventoryReservationsForOrderVariables`:
const getInventoryReservationsForOrderVars: GetInventoryReservationsForOrderVariables = {
  saleOrderId: ..., 
};

// Call the `getInventoryReservationsForOrderRef()` function to get a reference to the query.
const ref = getInventoryReservationsForOrderRef(getInventoryReservationsForOrderVars);
// Variables can be defined inline as well.
const ref = getInventoryReservationsForOrderRef({ saleOrderId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getInventoryReservationsForOrderRef(dataConnect, getInventoryReservationsForOrderVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.inventoryReservations);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservations);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `example` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## CreateBusiness
You can execute the `CreateBusiness` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createBusiness(vars: CreateBusinessVariables): MutationPromise<CreateBusinessData, CreateBusinessVariables>;

interface CreateBusinessRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateBusinessVariables): MutationRef<CreateBusinessData, CreateBusinessVariables>;
}
export const createBusinessRef: CreateBusinessRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createBusiness(dc: DataConnect, vars: CreateBusinessVariables): MutationPromise<CreateBusinessData, CreateBusinessVariables>;

interface CreateBusinessRef {
  ...
  (dc: DataConnect, vars: CreateBusinessVariables): MutationRef<CreateBusinessData, CreateBusinessVariables>;
}
export const createBusinessRef: CreateBusinessRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createBusinessRef:
```typescript
const name = createBusinessRef.operationName;
console.log(name);
```

### Variables
The `CreateBusiness` mutation requires an argument of type `CreateBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateBusinessVariables {
  name: string;
  slug: string;
  email: string;
  currency?: string | null;
}
```
### Return Type
Recall that executing the `CreateBusiness` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateBusinessData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateBusinessData {
  business_insert: Business_Key;
}
```
### Using `CreateBusiness`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createBusiness, CreateBusinessVariables } from '@dataconnect/generated';

// The `CreateBusiness` mutation requires an argument of type `CreateBusinessVariables`:
const createBusinessVars: CreateBusinessVariables = {
  name: ..., 
  slug: ..., 
  email: ..., 
  currency: ..., // optional
};

// Call the `createBusiness()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createBusiness(createBusinessVars);
// Variables can be defined inline as well.
const { data } = await createBusiness({ name: ..., slug: ..., email: ..., currency: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createBusiness(dataConnect, createBusinessVars);

console.log(data.business_insert);

// Or, you can use the `Promise` API.
createBusiness(createBusinessVars).then((response) => {
  const data = response.data;
  console.log(data.business_insert);
});
```

### Using `CreateBusiness`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createBusinessRef, CreateBusinessVariables } from '@dataconnect/generated';

// The `CreateBusiness` mutation requires an argument of type `CreateBusinessVariables`:
const createBusinessVars: CreateBusinessVariables = {
  name: ..., 
  slug: ..., 
  email: ..., 
  currency: ..., // optional
};

// Call the `createBusinessRef()` function to get a reference to the mutation.
const ref = createBusinessRef(createBusinessVars);
// Variables can be defined inline as well.
const ref = createBusinessRef({ name: ..., slug: ..., email: ..., currency: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createBusinessRef(dataConnect, createBusinessVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.business_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.business_insert);
});
```

## CreateBranch
You can execute the `CreateBranch` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createBranch(vars: CreateBranchVariables): MutationPromise<CreateBranchData, CreateBranchVariables>;

interface CreateBranchRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateBranchVariables): MutationRef<CreateBranchData, CreateBranchVariables>;
}
export const createBranchRef: CreateBranchRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createBranch(dc: DataConnect, vars: CreateBranchVariables): MutationPromise<CreateBranchData, CreateBranchVariables>;

interface CreateBranchRef {
  ...
  (dc: DataConnect, vars: CreateBranchVariables): MutationRef<CreateBranchData, CreateBranchVariables>;
}
export const createBranchRef: CreateBranchRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createBranchRef:
```typescript
const name = createBranchRef.operationName;
console.log(name);
```

### Variables
The `CreateBranch` mutation requires an argument of type `CreateBranchVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateBranchVariables {
  businessId: UUIDString;
  name: string;
  code: string;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  timezone: string;
  operatingHours?: string | null;
  isActive?: boolean | null;
}
```
### Return Type
Recall that executing the `CreateBranch` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateBranchData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateBranchData {
  branch_insert: Branch_Key;
}
```
### Using `CreateBranch`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createBranch, CreateBranchVariables } from '@dataconnect/generated';

// The `CreateBranch` mutation requires an argument of type `CreateBranchVariables`:
const createBranchVars: CreateBranchVariables = {
  businessId: ..., 
  name: ..., 
  code: ..., 
  phone: ..., // optional
  email: ..., // optional
  addressLine1: ..., 
  city: ..., 
  state: ..., 
  postalCode: ..., 
  country: ..., 
  timezone: ..., 
  operatingHours: ..., // optional
  isActive: ..., // optional
};

// Call the `createBranch()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createBranch(createBranchVars);
// Variables can be defined inline as well.
const { data } = await createBranch({ businessId: ..., name: ..., code: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., operatingHours: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createBranch(dataConnect, createBranchVars);

console.log(data.branch_insert);

// Or, you can use the `Promise` API.
createBranch(createBranchVars).then((response) => {
  const data = response.data;
  console.log(data.branch_insert);
});
```

### Using `CreateBranch`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createBranchRef, CreateBranchVariables } from '@dataconnect/generated';

// The `CreateBranch` mutation requires an argument of type `CreateBranchVariables`:
const createBranchVars: CreateBranchVariables = {
  businessId: ..., 
  name: ..., 
  code: ..., 
  phone: ..., // optional
  email: ..., // optional
  addressLine1: ..., 
  city: ..., 
  state: ..., 
  postalCode: ..., 
  country: ..., 
  timezone: ..., 
  operatingHours: ..., // optional
  isActive: ..., // optional
};

// Call the `createBranchRef()` function to get a reference to the mutation.
const ref = createBranchRef(createBranchVars);
// Variables can be defined inline as well.
const ref = createBranchRef({ businessId: ..., name: ..., code: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., operatingHours: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createBranchRef(dataConnect, createBranchVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.branch_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.branch_insert);
});
```

## UpdateBranch
You can execute the `UpdateBranch` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateBranch(vars: UpdateBranchVariables): MutationPromise<UpdateBranchData, UpdateBranchVariables>;

interface UpdateBranchRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateBranchVariables): MutationRef<UpdateBranchData, UpdateBranchVariables>;
}
export const updateBranchRef: UpdateBranchRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateBranch(dc: DataConnect, vars: UpdateBranchVariables): MutationPromise<UpdateBranchData, UpdateBranchVariables>;

interface UpdateBranchRef {
  ...
  (dc: DataConnect, vars: UpdateBranchVariables): MutationRef<UpdateBranchData, UpdateBranchVariables>;
}
export const updateBranchRef: UpdateBranchRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateBranchRef:
```typescript
const name = updateBranchRef.operationName;
console.log(name);
```

### Variables
The `UpdateBranch` mutation requires an argument of type `UpdateBranchVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateBranchVariables {
  id: UUIDString;
  name: string;
  code: string;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  timezone: string;
  operatingHours?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateBranch` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateBranchData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateBranchData {
  branch_update?: Branch_Key | null;
}
```
### Using `UpdateBranch`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateBranch, UpdateBranchVariables } from '@dataconnect/generated';

// The `UpdateBranch` mutation requires an argument of type `UpdateBranchVariables`:
const updateBranchVars: UpdateBranchVariables = {
  id: ..., 
  name: ..., 
  code: ..., 
  phone: ..., // optional
  email: ..., // optional
  addressLine1: ..., 
  city: ..., 
  state: ..., 
  postalCode: ..., 
  country: ..., 
  timezone: ..., 
  operatingHours: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateBranch()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateBranch(updateBranchVars);
// Variables can be defined inline as well.
const { data } = await updateBranch({ id: ..., name: ..., code: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., operatingHours: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateBranch(dataConnect, updateBranchVars);

console.log(data.branch_update);

// Or, you can use the `Promise` API.
updateBranch(updateBranchVars).then((response) => {
  const data = response.data;
  console.log(data.branch_update);
});
```

### Using `UpdateBranch`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateBranchRef, UpdateBranchVariables } from '@dataconnect/generated';

// The `UpdateBranch` mutation requires an argument of type `UpdateBranchVariables`:
const updateBranchVars: UpdateBranchVariables = {
  id: ..., 
  name: ..., 
  code: ..., 
  phone: ..., // optional
  email: ..., // optional
  addressLine1: ..., 
  city: ..., 
  state: ..., 
  postalCode: ..., 
  country: ..., 
  timezone: ..., 
  operatingHours: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateBranchRef()` function to get a reference to the mutation.
const ref = updateBranchRef(updateBranchVars);
// Variables can be defined inline as well.
const ref = updateBranchRef({ id: ..., name: ..., code: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., operatingHours: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateBranchRef(dataConnect, updateBranchVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.branch_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.branch_update);
});
```

## CreateUserProfile
You can execute the `CreateUserProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createUserProfile(vars: CreateUserProfileVariables): MutationPromise<CreateUserProfileData, CreateUserProfileVariables>;

interface CreateUserProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateUserProfileVariables): MutationRef<CreateUserProfileData, CreateUserProfileVariables>;
}
export const createUserProfileRef: CreateUserProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createUserProfile(dc: DataConnect, vars: CreateUserProfileVariables): MutationPromise<CreateUserProfileData, CreateUserProfileVariables>;

interface CreateUserProfileRef {
  ...
  (dc: DataConnect, vars: CreateUserProfileVariables): MutationRef<CreateUserProfileData, CreateUserProfileVariables>;
}
export const createUserProfileRef: CreateUserProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createUserProfileRef:
```typescript
const name = createUserProfileRef.operationName;
console.log(name);
```

### Variables
The `CreateUserProfile` mutation requires an argument of type `CreateUserProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateUserProfileVariables {
  authUid: string;
  email?: string | null;
  phone?: string | null;
  fullName: string;
}
```
### Return Type
Recall that executing the `CreateUserProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateUserProfileData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateUserProfileData {
  userProfile_insert: UserProfile_Key;
}
```
### Using `CreateUserProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createUserProfile, CreateUserProfileVariables } from '@dataconnect/generated';

// The `CreateUserProfile` mutation requires an argument of type `CreateUserProfileVariables`:
const createUserProfileVars: CreateUserProfileVariables = {
  authUid: ..., 
  email: ..., // optional
  phone: ..., // optional
  fullName: ..., 
};

// Call the `createUserProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createUserProfile(createUserProfileVars);
// Variables can be defined inline as well.
const { data } = await createUserProfile({ authUid: ..., email: ..., phone: ..., fullName: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createUserProfile(dataConnect, createUserProfileVars);

console.log(data.userProfile_insert);

// Or, you can use the `Promise` API.
createUserProfile(createUserProfileVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_insert);
});
```

### Using `CreateUserProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createUserProfileRef, CreateUserProfileVariables } from '@dataconnect/generated';

// The `CreateUserProfile` mutation requires an argument of type `CreateUserProfileVariables`:
const createUserProfileVars: CreateUserProfileVariables = {
  authUid: ..., 
  email: ..., // optional
  phone: ..., // optional
  fullName: ..., 
};

// Call the `createUserProfileRef()` function to get a reference to the mutation.
const ref = createUserProfileRef(createUserProfileVars);
// Variables can be defined inline as well.
const ref = createUserProfileRef({ authUid: ..., email: ..., phone: ..., fullName: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createUserProfileRef(dataConnect, createUserProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userProfile_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile_insert);
});
```

## CreateRole
You can execute the `CreateRole` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createRole(vars: CreateRoleVariables): MutationPromise<CreateRoleData, CreateRoleVariables>;

interface CreateRoleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateRoleVariables): MutationRef<CreateRoleData, CreateRoleVariables>;
}
export const createRoleRef: CreateRoleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createRole(dc: DataConnect, vars: CreateRoleVariables): MutationPromise<CreateRoleData, CreateRoleVariables>;

interface CreateRoleRef {
  ...
  (dc: DataConnect, vars: CreateRoleVariables): MutationRef<CreateRoleData, CreateRoleVariables>;
}
export const createRoleRef: CreateRoleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createRoleRef:
```typescript
const name = createRoleRef.operationName;
console.log(name);
```

### Variables
The `CreateRole` mutation requires an argument of type `CreateRoleVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateRoleVariables {
  businessId?: UUIDString | null;
  code: string;
  name: string;
  isSystem?: boolean | null;
}
```
### Return Type
Recall that executing the `CreateRole` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateRoleData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateRoleData {
  role_insert: Role_Key;
}
```
### Using `CreateRole`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createRole, CreateRoleVariables } from '@dataconnect/generated';

// The `CreateRole` mutation requires an argument of type `CreateRoleVariables`:
const createRoleVars: CreateRoleVariables = {
  businessId: ..., // optional
  code: ..., 
  name: ..., 
  isSystem: ..., // optional
};

// Call the `createRole()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createRole(createRoleVars);
// Variables can be defined inline as well.
const { data } = await createRole({ businessId: ..., code: ..., name: ..., isSystem: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createRole(dataConnect, createRoleVars);

console.log(data.role_insert);

// Or, you can use the `Promise` API.
createRole(createRoleVars).then((response) => {
  const data = response.data;
  console.log(data.role_insert);
});
```

### Using `CreateRole`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createRoleRef, CreateRoleVariables } from '@dataconnect/generated';

// The `CreateRole` mutation requires an argument of type `CreateRoleVariables`:
const createRoleVars: CreateRoleVariables = {
  businessId: ..., // optional
  code: ..., 
  name: ..., 
  isSystem: ..., // optional
};

// Call the `createRoleRef()` function to get a reference to the mutation.
const ref = createRoleRef(createRoleVars);
// Variables can be defined inline as well.
const ref = createRoleRef({ businessId: ..., code: ..., name: ..., isSystem: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createRoleRef(dataConnect, createRoleVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.role_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.role_insert);
});
```

## CreateBusinessMembership
You can execute the `CreateBusinessMembership` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createBusinessMembership(vars: CreateBusinessMembershipVariables): MutationPromise<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;

interface CreateBusinessMembershipRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateBusinessMembershipVariables): MutationRef<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
}
export const createBusinessMembershipRef: CreateBusinessMembershipRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createBusinessMembership(dc: DataConnect, vars: CreateBusinessMembershipVariables): MutationPromise<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;

interface CreateBusinessMembershipRef {
  ...
  (dc: DataConnect, vars: CreateBusinessMembershipVariables): MutationRef<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
}
export const createBusinessMembershipRef: CreateBusinessMembershipRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createBusinessMembershipRef:
```typescript
const name = createBusinessMembershipRef.operationName;
console.log(name);
```

### Variables
The `CreateBusinessMembership` mutation requires an argument of type `CreateBusinessMembershipVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateBusinessMembershipVariables {
  businessId: UUIDString;
  userId: UUIDString;
  branchId?: UUIDString | null;
}
```
### Return Type
Recall that executing the `CreateBusinessMembership` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateBusinessMembershipData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateBusinessMembershipData {
  businessMembership_insert: BusinessMembership_Key;
}
```
### Using `CreateBusinessMembership`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createBusinessMembership, CreateBusinessMembershipVariables } from '@dataconnect/generated';

// The `CreateBusinessMembership` mutation requires an argument of type `CreateBusinessMembershipVariables`:
const createBusinessMembershipVars: CreateBusinessMembershipVariables = {
  businessId: ..., 
  userId: ..., 
  branchId: ..., // optional
};

// Call the `createBusinessMembership()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createBusinessMembership(createBusinessMembershipVars);
// Variables can be defined inline as well.
const { data } = await createBusinessMembership({ businessId: ..., userId: ..., branchId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createBusinessMembership(dataConnect, createBusinessMembershipVars);

console.log(data.businessMembership_insert);

// Or, you can use the `Promise` API.
createBusinessMembership(createBusinessMembershipVars).then((response) => {
  const data = response.data;
  console.log(data.businessMembership_insert);
});
```

### Using `CreateBusinessMembership`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createBusinessMembershipRef, CreateBusinessMembershipVariables } from '@dataconnect/generated';

// The `CreateBusinessMembership` mutation requires an argument of type `CreateBusinessMembershipVariables`:
const createBusinessMembershipVars: CreateBusinessMembershipVariables = {
  businessId: ..., 
  userId: ..., 
  branchId: ..., // optional
};

// Call the `createBusinessMembershipRef()` function to get a reference to the mutation.
const ref = createBusinessMembershipRef(createBusinessMembershipVars);
// Variables can be defined inline as well.
const ref = createBusinessMembershipRef({ businessId: ..., userId: ..., branchId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createBusinessMembershipRef(dataConnect, createBusinessMembershipVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.businessMembership_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.businessMembership_insert);
});
```

## CreateUserRole
You can execute the `CreateUserRole` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createUserRole(vars: CreateUserRoleVariables): MutationPromise<CreateUserRoleData, CreateUserRoleVariables>;

interface CreateUserRoleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateUserRoleVariables): MutationRef<CreateUserRoleData, CreateUserRoleVariables>;
}
export const createUserRoleRef: CreateUserRoleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createUserRole(dc: DataConnect, vars: CreateUserRoleVariables): MutationPromise<CreateUserRoleData, CreateUserRoleVariables>;

interface CreateUserRoleRef {
  ...
  (dc: DataConnect, vars: CreateUserRoleVariables): MutationRef<CreateUserRoleData, CreateUserRoleVariables>;
}
export const createUserRoleRef: CreateUserRoleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createUserRoleRef:
```typescript
const name = createUserRoleRef.operationName;
console.log(name);
```

### Variables
The `CreateUserRole` mutation requires an argument of type `CreateUserRoleVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateUserRoleVariables {
  businessId: UUIDString;
  membershipId: UUIDString;
  userId: UUIDString;
  roleId: UUIDString;
  branchId?: UUIDString | null;
}
```
### Return Type
Recall that executing the `CreateUserRole` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateUserRoleData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateUserRoleData {
  userRole_insert: UserRole_Key;
}
```
### Using `CreateUserRole`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createUserRole, CreateUserRoleVariables } from '@dataconnect/generated';

// The `CreateUserRole` mutation requires an argument of type `CreateUserRoleVariables`:
const createUserRoleVars: CreateUserRoleVariables = {
  businessId: ..., 
  membershipId: ..., 
  userId: ..., 
  roleId: ..., 
  branchId: ..., // optional
};

// Call the `createUserRole()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createUserRole(createUserRoleVars);
// Variables can be defined inline as well.
const { data } = await createUserRole({ businessId: ..., membershipId: ..., userId: ..., roleId: ..., branchId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createUserRole(dataConnect, createUserRoleVars);

console.log(data.userRole_insert);

// Or, you can use the `Promise` API.
createUserRole(createUserRoleVars).then((response) => {
  const data = response.data;
  console.log(data.userRole_insert);
});
```

### Using `CreateUserRole`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createUserRoleRef, CreateUserRoleVariables } from '@dataconnect/generated';

// The `CreateUserRole` mutation requires an argument of type `CreateUserRoleVariables`:
const createUserRoleVars: CreateUserRoleVariables = {
  businessId: ..., 
  membershipId: ..., 
  userId: ..., 
  roleId: ..., 
  branchId: ..., // optional
};

// Call the `createUserRoleRef()` function to get a reference to the mutation.
const ref = createUserRoleRef(createUserRoleVars);
// Variables can be defined inline as well.
const ref = createUserRoleRef({ businessId: ..., membershipId: ..., userId: ..., roleId: ..., branchId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createUserRoleRef(dataConnect, createUserRoleVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userRole_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userRole_insert);
});
```

## UpdateUserLastLogin
You can execute the `UpdateUserLastLogin` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateUserLastLogin(vars: UpdateUserLastLoginVariables): MutationPromise<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;

interface UpdateUserLastLoginRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateUserLastLoginVariables): MutationRef<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
}
export const updateUserLastLoginRef: UpdateUserLastLoginRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateUserLastLogin(dc: DataConnect, vars: UpdateUserLastLoginVariables): MutationPromise<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;

interface UpdateUserLastLoginRef {
  ...
  (dc: DataConnect, vars: UpdateUserLastLoginVariables): MutationRef<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
}
export const updateUserLastLoginRef: UpdateUserLastLoginRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateUserLastLoginRef:
```typescript
const name = updateUserLastLoginRef.operationName;
console.log(name);
```

### Variables
The `UpdateUserLastLogin` mutation requires an argument of type `UpdateUserLastLoginVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateUserLastLoginVariables {
  id: UUIDString;
  lastLoginAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateUserLastLogin` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateUserLastLoginData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateUserLastLoginData {
  userProfile_update?: UserProfile_Key | null;
}
```
### Using `UpdateUserLastLogin`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateUserLastLogin, UpdateUserLastLoginVariables } from '@dataconnect/generated';

// The `UpdateUserLastLogin` mutation requires an argument of type `UpdateUserLastLoginVariables`:
const updateUserLastLoginVars: UpdateUserLastLoginVariables = {
  id: ..., 
  lastLoginAt: ..., 
};

// Call the `updateUserLastLogin()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateUserLastLogin(updateUserLastLoginVars);
// Variables can be defined inline as well.
const { data } = await updateUserLastLogin({ id: ..., lastLoginAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateUserLastLogin(dataConnect, updateUserLastLoginVars);

console.log(data.userProfile_update);

// Or, you can use the `Promise` API.
updateUserLastLogin(updateUserLastLoginVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_update);
});
```

### Using `UpdateUserLastLogin`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateUserLastLoginRef, UpdateUserLastLoginVariables } from '@dataconnect/generated';

// The `UpdateUserLastLogin` mutation requires an argument of type `UpdateUserLastLoginVariables`:
const updateUserLastLoginVars: UpdateUserLastLoginVariables = {
  id: ..., 
  lastLoginAt: ..., 
};

// Call the `updateUserLastLoginRef()` function to get a reference to the mutation.
const ref = updateUserLastLoginRef(updateUserLastLoginVars);
// Variables can be defined inline as well.
const ref = updateUserLastLoginRef({ id: ..., lastLoginAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateUserLastLoginRef(dataConnect, updateUserLastLoginVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userProfile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile_update);
});
```

## RegisterBusinessOwner
You can execute the `RegisterBusinessOwner` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
registerBusinessOwner(vars: RegisterBusinessOwnerVariables): MutationPromise<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;

interface RegisterBusinessOwnerRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: RegisterBusinessOwnerVariables): MutationRef<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
}
export const registerBusinessOwnerRef: RegisterBusinessOwnerRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
registerBusinessOwner(dc: DataConnect, vars: RegisterBusinessOwnerVariables): MutationPromise<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;

interface RegisterBusinessOwnerRef {
  ...
  (dc: DataConnect, vars: RegisterBusinessOwnerVariables): MutationRef<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
}
export const registerBusinessOwnerRef: RegisterBusinessOwnerRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the registerBusinessOwnerRef:
```typescript
const name = registerBusinessOwnerRef.operationName;
console.log(name);
```

### Variables
The `RegisterBusinessOwner` mutation requires an argument of type `RegisterBusinessOwnerVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface RegisterBusinessOwnerVariables {
  businessId: UUIDString;
  businessName: string;
  businessSlug: string;
  businessEmail: string;
  businessPhone?: string | null;
  businessType?: string | null;
  currency: string;
  taxIdentifier?: string | null;
  branchId: UUIDString;
  branchName: string;
  branchCode: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  timezone: string;
  userId: UUIDString;
  authUid: string;
  ownerEmail: string;
  ownerPhone?: string | null;
  ownerFullName: string;
  roleId: UUIDString;
  membershipId: UUIDString;
  planCode: string;
  billingCycle: string;
  subscriptionStatus: string;
  maxBranches: number;
  maxUsers: number;
}
```
### Return Type
Recall that executing the `RegisterBusinessOwner` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `RegisterBusinessOwnerData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface RegisterBusinessOwnerData {
  business_insert: Business_Key;
  branch_insert: Branch_Key;
  userProfile_insert: UserProfile_Key;
  role_insert: Role_Key;
  businessMembership_insert: BusinessMembership_Key;
  userRole_insert: UserRole_Key;
  businessSubscription_insert: BusinessSubscription_Key;
}
```
### Using `RegisterBusinessOwner`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, registerBusinessOwner, RegisterBusinessOwnerVariables } from '@dataconnect/generated';

// The `RegisterBusinessOwner` mutation requires an argument of type `RegisterBusinessOwnerVariables`:
const registerBusinessOwnerVars: RegisterBusinessOwnerVariables = {
  businessId: ..., 
  businessName: ..., 
  businessSlug: ..., 
  businessEmail: ..., 
  businessPhone: ..., // optional
  businessType: ..., // optional
  currency: ..., 
  taxIdentifier: ..., // optional
  branchId: ..., 
  branchName: ..., 
  branchCode: ..., 
  addressLine1: ..., 
  city: ..., 
  state: ..., 
  postalCode: ..., 
  country: ..., 
  timezone: ..., 
  userId: ..., 
  authUid: ..., 
  ownerEmail: ..., 
  ownerPhone: ..., // optional
  ownerFullName: ..., 
  roleId: ..., 
  membershipId: ..., 
  planCode: ..., 
  billingCycle: ..., 
  subscriptionStatus: ..., 
  maxBranches: ..., 
  maxUsers: ..., 
};

// Call the `registerBusinessOwner()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await registerBusinessOwner(registerBusinessOwnerVars);
// Variables can be defined inline as well.
const { data } = await registerBusinessOwner({ businessId: ..., businessName: ..., businessSlug: ..., businessEmail: ..., businessPhone: ..., businessType: ..., currency: ..., taxIdentifier: ..., branchId: ..., branchName: ..., branchCode: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., userId: ..., authUid: ..., ownerEmail: ..., ownerPhone: ..., ownerFullName: ..., roleId: ..., membershipId: ..., planCode: ..., billingCycle: ..., subscriptionStatus: ..., maxBranches: ..., maxUsers: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await registerBusinessOwner(dataConnect, registerBusinessOwnerVars);

console.log(data.business_insert);
console.log(data.branch_insert);
console.log(data.userProfile_insert);
console.log(data.role_insert);
console.log(data.businessMembership_insert);
console.log(data.userRole_insert);
console.log(data.businessSubscription_insert);

// Or, you can use the `Promise` API.
registerBusinessOwner(registerBusinessOwnerVars).then((response) => {
  const data = response.data;
  console.log(data.business_insert);
  console.log(data.branch_insert);
  console.log(data.userProfile_insert);
  console.log(data.role_insert);
  console.log(data.businessMembership_insert);
  console.log(data.userRole_insert);
  console.log(data.businessSubscription_insert);
});
```

### Using `RegisterBusinessOwner`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, registerBusinessOwnerRef, RegisterBusinessOwnerVariables } from '@dataconnect/generated';

// The `RegisterBusinessOwner` mutation requires an argument of type `RegisterBusinessOwnerVariables`:
const registerBusinessOwnerVars: RegisterBusinessOwnerVariables = {
  businessId: ..., 
  businessName: ..., 
  businessSlug: ..., 
  businessEmail: ..., 
  businessPhone: ..., // optional
  businessType: ..., // optional
  currency: ..., 
  taxIdentifier: ..., // optional
  branchId: ..., 
  branchName: ..., 
  branchCode: ..., 
  addressLine1: ..., 
  city: ..., 
  state: ..., 
  postalCode: ..., 
  country: ..., 
  timezone: ..., 
  userId: ..., 
  authUid: ..., 
  ownerEmail: ..., 
  ownerPhone: ..., // optional
  ownerFullName: ..., 
  roleId: ..., 
  membershipId: ..., 
  planCode: ..., 
  billingCycle: ..., 
  subscriptionStatus: ..., 
  maxBranches: ..., 
  maxUsers: ..., 
};

// Call the `registerBusinessOwnerRef()` function to get a reference to the mutation.
const ref = registerBusinessOwnerRef(registerBusinessOwnerVars);
// Variables can be defined inline as well.
const ref = registerBusinessOwnerRef({ businessId: ..., businessName: ..., businessSlug: ..., businessEmail: ..., businessPhone: ..., businessType: ..., currency: ..., taxIdentifier: ..., branchId: ..., branchName: ..., branchCode: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., userId: ..., authUid: ..., ownerEmail: ..., ownerPhone: ..., ownerFullName: ..., roleId: ..., membershipId: ..., planCode: ..., billingCycle: ..., subscriptionStatus: ..., maxBranches: ..., maxUsers: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = registerBusinessOwnerRef(dataConnect, registerBusinessOwnerVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.business_insert);
console.log(data.branch_insert);
console.log(data.userProfile_insert);
console.log(data.role_insert);
console.log(data.businessMembership_insert);
console.log(data.userRole_insert);
console.log(data.businessSubscription_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.business_insert);
  console.log(data.branch_insert);
  console.log(data.userProfile_insert);
  console.log(data.role_insert);
  console.log(data.businessMembership_insert);
  console.log(data.userRole_insert);
  console.log(data.businessSubscription_insert);
});
```

## UpdateBusinessProfile
You can execute the `UpdateBusinessProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateBusinessProfile(vars: UpdateBusinessProfileVariables): MutationPromise<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;

interface UpdateBusinessProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateBusinessProfileVariables): MutationRef<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
}
export const updateBusinessProfileRef: UpdateBusinessProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateBusinessProfile(dc: DataConnect, vars: UpdateBusinessProfileVariables): MutationPromise<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;

interface UpdateBusinessProfileRef {
  ...
  (dc: DataConnect, vars: UpdateBusinessProfileVariables): MutationRef<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
}
export const updateBusinessProfileRef: UpdateBusinessProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateBusinessProfileRef:
```typescript
const name = updateBusinessProfileRef.operationName;
console.log(name);
```

### Variables
The `UpdateBusinessProfile` mutation requires an argument of type `UpdateBusinessProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateBusinessProfileVariables {
  id: UUIDString;
  name: string;
  businessType?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  email: string;
  phone?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country: string;
  timezone: string;
  currency: string;
  taxIdentifier?: string | null;
  taxRate?: number | null;
  operatingHours?: string | null;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateBusinessProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateBusinessProfileData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateBusinessProfileData {
  business_update?: Business_Key | null;
}
```
### Using `UpdateBusinessProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateBusinessProfile, UpdateBusinessProfileVariables } from '@dataconnect/generated';

// The `UpdateBusinessProfile` mutation requires an argument of type `UpdateBusinessProfileVariables`:
const updateBusinessProfileVars: UpdateBusinessProfileVariables = {
  id: ..., 
  name: ..., 
  businessType: ..., // optional
  description: ..., // optional
  logoUrl: ..., // optional
  email: ..., 
  phone: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  country: ..., 
  timezone: ..., 
  currency: ..., 
  taxIdentifier: ..., // optional
  taxRate: ..., // optional
  operatingHours: ..., // optional
  updatedAt: ..., 
};

// Call the `updateBusinessProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateBusinessProfile(updateBusinessProfileVars);
// Variables can be defined inline as well.
const { data } = await updateBusinessProfile({ id: ..., name: ..., businessType: ..., description: ..., logoUrl: ..., email: ..., phone: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., currency: ..., taxIdentifier: ..., taxRate: ..., operatingHours: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateBusinessProfile(dataConnect, updateBusinessProfileVars);

console.log(data.business_update);

// Or, you can use the `Promise` API.
updateBusinessProfile(updateBusinessProfileVars).then((response) => {
  const data = response.data;
  console.log(data.business_update);
});
```

### Using `UpdateBusinessProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateBusinessProfileRef, UpdateBusinessProfileVariables } from '@dataconnect/generated';

// The `UpdateBusinessProfile` mutation requires an argument of type `UpdateBusinessProfileVariables`:
const updateBusinessProfileVars: UpdateBusinessProfileVariables = {
  id: ..., 
  name: ..., 
  businessType: ..., // optional
  description: ..., // optional
  logoUrl: ..., // optional
  email: ..., 
  phone: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  country: ..., 
  timezone: ..., 
  currency: ..., 
  taxIdentifier: ..., // optional
  taxRate: ..., // optional
  operatingHours: ..., // optional
  updatedAt: ..., 
};

// Call the `updateBusinessProfileRef()` function to get a reference to the mutation.
const ref = updateBusinessProfileRef(updateBusinessProfileVars);
// Variables can be defined inline as well.
const ref = updateBusinessProfileRef({ id: ..., name: ..., businessType: ..., description: ..., logoUrl: ..., email: ..., phone: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., currency: ..., taxIdentifier: ..., taxRate: ..., operatingHours: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateBusinessProfileRef(dataConnect, updateBusinessProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.business_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.business_update);
});
```

## CreateCustomer
You can execute the `CreateCustomer` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createCustomer(vars: CreateCustomerVariables): MutationPromise<CreateCustomerData, CreateCustomerVariables>;

interface CreateCustomerRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateCustomerVariables): MutationRef<CreateCustomerData, CreateCustomerVariables>;
}
export const createCustomerRef: CreateCustomerRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createCustomer(dc: DataConnect, vars: CreateCustomerVariables): MutationPromise<CreateCustomerData, CreateCustomerVariables>;

interface CreateCustomerRef {
  ...
  (dc: DataConnect, vars: CreateCustomerVariables): MutationRef<CreateCustomerData, CreateCustomerVariables>;
}
export const createCustomerRef: CreateCustomerRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createCustomerRef:
```typescript
const name = createCustomerRef.operationName;
console.log(name);
```

### Variables
The `CreateCustomer` mutation requires an argument of type `CreateCustomerVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateCustomerVariables {
  businessId: UUIDString;
  branchId?: UUIDString | null;
  fullName: string;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  segment: string;
  loyaltyTier: string;
  loyaltyPoints: number;
  notes?: string | null;
  isActive: boolean;
}
```
### Return Type
Recall that executing the `CreateCustomer` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateCustomerData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateCustomerData {
  customer_insert: Customer_Key;
}
```
### Using `CreateCustomer`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createCustomer, CreateCustomerVariables } from '@dataconnect/generated';

// The `CreateCustomer` mutation requires an argument of type `CreateCustomerVariables`:
const createCustomerVars: CreateCustomerVariables = {
  businessId: ..., 
  branchId: ..., // optional
  fullName: ..., 
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  segment: ..., 
  loyaltyTier: ..., 
  loyaltyPoints: ..., 
  notes: ..., // optional
  isActive: ..., 
};

// Call the `createCustomer()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createCustomer(createCustomerVars);
// Variables can be defined inline as well.
const { data } = await createCustomer({ businessId: ..., branchId: ..., fullName: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., segment: ..., loyaltyTier: ..., loyaltyPoints: ..., notes: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createCustomer(dataConnect, createCustomerVars);

console.log(data.customer_insert);

// Or, you can use the `Promise` API.
createCustomer(createCustomerVars).then((response) => {
  const data = response.data;
  console.log(data.customer_insert);
});
```

### Using `CreateCustomer`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createCustomerRef, CreateCustomerVariables } from '@dataconnect/generated';

// The `CreateCustomer` mutation requires an argument of type `CreateCustomerVariables`:
const createCustomerVars: CreateCustomerVariables = {
  businessId: ..., 
  branchId: ..., // optional
  fullName: ..., 
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  segment: ..., 
  loyaltyTier: ..., 
  loyaltyPoints: ..., 
  notes: ..., // optional
  isActive: ..., 
};

// Call the `createCustomerRef()` function to get a reference to the mutation.
const ref = createCustomerRef(createCustomerVars);
// Variables can be defined inline as well.
const ref = createCustomerRef({ businessId: ..., branchId: ..., fullName: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., segment: ..., loyaltyTier: ..., loyaltyPoints: ..., notes: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createCustomerRef(dataConnect, createCustomerVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.customer_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.customer_insert);
});
```

## UpdateCustomer
You can execute the `UpdateCustomer` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateCustomer(vars: UpdateCustomerVariables): MutationPromise<UpdateCustomerData, UpdateCustomerVariables>;

interface UpdateCustomerRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateCustomerVariables): MutationRef<UpdateCustomerData, UpdateCustomerVariables>;
}
export const updateCustomerRef: UpdateCustomerRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateCustomer(dc: DataConnect, vars: UpdateCustomerVariables): MutationPromise<UpdateCustomerData, UpdateCustomerVariables>;

interface UpdateCustomerRef {
  ...
  (dc: DataConnect, vars: UpdateCustomerVariables): MutationRef<UpdateCustomerData, UpdateCustomerVariables>;
}
export const updateCustomerRef: UpdateCustomerRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateCustomerRef:
```typescript
const name = updateCustomerRef.operationName;
console.log(name);
```

### Variables
The `UpdateCustomer` mutation requires an argument of type `UpdateCustomerVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateCustomerVariables {
  id: UUIDString;
  branchId?: UUIDString | null;
  fullName: string;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  segment: string;
  loyaltyTier: string;
  loyaltyPoints: number;
  notes?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateCustomer` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateCustomerData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateCustomerData {
  customer_update?: Customer_Key | null;
}
```
### Using `UpdateCustomer`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateCustomer, UpdateCustomerVariables } from '@dataconnect/generated';

// The `UpdateCustomer` mutation requires an argument of type `UpdateCustomerVariables`:
const updateCustomerVars: UpdateCustomerVariables = {
  id: ..., 
  branchId: ..., // optional
  fullName: ..., 
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  segment: ..., 
  loyaltyTier: ..., 
  loyaltyPoints: ..., 
  notes: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateCustomer()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateCustomer(updateCustomerVars);
// Variables can be defined inline as well.
const { data } = await updateCustomer({ id: ..., branchId: ..., fullName: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., segment: ..., loyaltyTier: ..., loyaltyPoints: ..., notes: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateCustomer(dataConnect, updateCustomerVars);

console.log(data.customer_update);

// Or, you can use the `Promise` API.
updateCustomer(updateCustomerVars).then((response) => {
  const data = response.data;
  console.log(data.customer_update);
});
```

### Using `UpdateCustomer`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateCustomerRef, UpdateCustomerVariables } from '@dataconnect/generated';

// The `UpdateCustomer` mutation requires an argument of type `UpdateCustomerVariables`:
const updateCustomerVars: UpdateCustomerVariables = {
  id: ..., 
  branchId: ..., // optional
  fullName: ..., 
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  segment: ..., 
  loyaltyTier: ..., 
  loyaltyPoints: ..., 
  notes: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateCustomerRef()` function to get a reference to the mutation.
const ref = updateCustomerRef(updateCustomerVars);
// Variables can be defined inline as well.
const ref = updateCustomerRef({ id: ..., branchId: ..., fullName: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., segment: ..., loyaltyTier: ..., loyaltyPoints: ..., notes: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateCustomerRef(dataConnect, updateCustomerVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.customer_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.customer_update);
});
```

## CreateProductCategory
You can execute the `CreateProductCategory` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createProductCategory(vars: CreateProductCategoryVariables): MutationPromise<CreateProductCategoryData, CreateProductCategoryVariables>;

interface CreateProductCategoryRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProductCategoryVariables): MutationRef<CreateProductCategoryData, CreateProductCategoryVariables>;
}
export const createProductCategoryRef: CreateProductCategoryRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createProductCategory(dc: DataConnect, vars: CreateProductCategoryVariables): MutationPromise<CreateProductCategoryData, CreateProductCategoryVariables>;

interface CreateProductCategoryRef {
  ...
  (dc: DataConnect, vars: CreateProductCategoryVariables): MutationRef<CreateProductCategoryData, CreateProductCategoryVariables>;
}
export const createProductCategoryRef: CreateProductCategoryRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createProductCategoryRef:
```typescript
const name = createProductCategoryRef.operationName;
console.log(name);
```

### Variables
The `CreateProductCategory` mutation requires an argument of type `CreateProductCategoryVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateProductCategoryVariables {
  businessId: UUIDString;
  name: string;
  description?: string | null;
  isActive: boolean;
}
```
### Return Type
Recall that executing the `CreateProductCategory` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateProductCategoryData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateProductCategoryData {
  productCategory_insert: ProductCategory_Key;
}
```
### Using `CreateProductCategory`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createProductCategory, CreateProductCategoryVariables } from '@dataconnect/generated';

// The `CreateProductCategory` mutation requires an argument of type `CreateProductCategoryVariables`:
const createProductCategoryVars: CreateProductCategoryVariables = {
  businessId: ..., 
  name: ..., 
  description: ..., // optional
  isActive: ..., 
};

// Call the `createProductCategory()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createProductCategory(createProductCategoryVars);
// Variables can be defined inline as well.
const { data } = await createProductCategory({ businessId: ..., name: ..., description: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createProductCategory(dataConnect, createProductCategoryVars);

console.log(data.productCategory_insert);

// Or, you can use the `Promise` API.
createProductCategory(createProductCategoryVars).then((response) => {
  const data = response.data;
  console.log(data.productCategory_insert);
});
```

### Using `CreateProductCategory`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createProductCategoryRef, CreateProductCategoryVariables } from '@dataconnect/generated';

// The `CreateProductCategory` mutation requires an argument of type `CreateProductCategoryVariables`:
const createProductCategoryVars: CreateProductCategoryVariables = {
  businessId: ..., 
  name: ..., 
  description: ..., // optional
  isActive: ..., 
};

// Call the `createProductCategoryRef()` function to get a reference to the mutation.
const ref = createProductCategoryRef(createProductCategoryVars);
// Variables can be defined inline as well.
const ref = createProductCategoryRef({ businessId: ..., name: ..., description: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createProductCategoryRef(dataConnect, createProductCategoryVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.productCategory_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.productCategory_insert);
});
```

## UpdateProductCategory
You can execute the `UpdateProductCategory` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateProductCategory(vars: UpdateProductCategoryVariables): MutationPromise<UpdateProductCategoryData, UpdateProductCategoryVariables>;

interface UpdateProductCategoryRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProductCategoryVariables): MutationRef<UpdateProductCategoryData, UpdateProductCategoryVariables>;
}
export const updateProductCategoryRef: UpdateProductCategoryRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateProductCategory(dc: DataConnect, vars: UpdateProductCategoryVariables): MutationPromise<UpdateProductCategoryData, UpdateProductCategoryVariables>;

interface UpdateProductCategoryRef {
  ...
  (dc: DataConnect, vars: UpdateProductCategoryVariables): MutationRef<UpdateProductCategoryData, UpdateProductCategoryVariables>;
}
export const updateProductCategoryRef: UpdateProductCategoryRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateProductCategoryRef:
```typescript
const name = updateProductCategoryRef.operationName;
console.log(name);
```

### Variables
The `UpdateProductCategory` mutation requires an argument of type `UpdateProductCategoryVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateProductCategoryVariables {
  id: UUIDString;
  name: string;
  description?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateProductCategory` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateProductCategoryData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateProductCategoryData {
  productCategory_update?: ProductCategory_Key | null;
}
```
### Using `UpdateProductCategory`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateProductCategory, UpdateProductCategoryVariables } from '@dataconnect/generated';

// The `UpdateProductCategory` mutation requires an argument of type `UpdateProductCategoryVariables`:
const updateProductCategoryVars: UpdateProductCategoryVariables = {
  id: ..., 
  name: ..., 
  description: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateProductCategory()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateProductCategory(updateProductCategoryVars);
// Variables can be defined inline as well.
const { data } = await updateProductCategory({ id: ..., name: ..., description: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateProductCategory(dataConnect, updateProductCategoryVars);

console.log(data.productCategory_update);

// Or, you can use the `Promise` API.
updateProductCategory(updateProductCategoryVars).then((response) => {
  const data = response.data;
  console.log(data.productCategory_update);
});
```

### Using `UpdateProductCategory`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateProductCategoryRef, UpdateProductCategoryVariables } from '@dataconnect/generated';

// The `UpdateProductCategory` mutation requires an argument of type `UpdateProductCategoryVariables`:
const updateProductCategoryVars: UpdateProductCategoryVariables = {
  id: ..., 
  name: ..., 
  description: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateProductCategoryRef()` function to get a reference to the mutation.
const ref = updateProductCategoryRef(updateProductCategoryVars);
// Variables can be defined inline as well.
const ref = updateProductCategoryRef({ id: ..., name: ..., description: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateProductCategoryRef(dataConnect, updateProductCategoryVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.productCategory_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.productCategory_update);
});
```

## CreateProduct
You can execute the `CreateProduct` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createProduct(vars: CreateProductVariables): MutationPromise<CreateProductData, CreateProductVariables>;

interface CreateProductRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProductVariables): MutationRef<CreateProductData, CreateProductVariables>;
}
export const createProductRef: CreateProductRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createProduct(dc: DataConnect, vars: CreateProductVariables): MutationPromise<CreateProductData, CreateProductVariables>;

interface CreateProductRef {
  ...
  (dc: DataConnect, vars: CreateProductVariables): MutationRef<CreateProductData, CreateProductVariables>;
}
export const createProductRef: CreateProductRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createProductRef:
```typescript
const name = createProductRef.operationName;
console.log(name);
```

### Variables
The `CreateProduct` mutation requires an argument of type `CreateProductVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateProductVariables {
  businessId: UUIDString;
  branchId?: UUIDString | null;
  categoryId?: UUIDString | null;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  brand?: string | null;
  unit: string;
  productType: string;
  costPrice: number;
  sellingPrice: number;
  taxRate?: number | null;
  taxInclusive: boolean;
  hsnCode?: string | null;
  taxClassification: string;
  imageUrl?: string | null;
  variantsJson?: string | null;
  isActive: boolean;
}
```
### Return Type
Recall that executing the `CreateProduct` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateProductData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateProductData {
  product_insert: Product_Key;
}
```
### Using `CreateProduct`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createProduct, CreateProductVariables } from '@dataconnect/generated';

// The `CreateProduct` mutation requires an argument of type `CreateProductVariables`:
const createProductVars: CreateProductVariables = {
  businessId: ..., 
  branchId: ..., // optional
  categoryId: ..., // optional
  name: ..., 
  sku: ..., 
  barcode: ..., // optional
  description: ..., // optional
  brand: ..., // optional
  unit: ..., 
  productType: ..., 
  costPrice: ..., 
  sellingPrice: ..., 
  taxRate: ..., // optional
  taxInclusive: ..., 
  hsnCode: ..., // optional
  taxClassification: ..., 
  imageUrl: ..., // optional
  variantsJson: ..., // optional
  isActive: ..., 
};

// Call the `createProduct()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createProduct(createProductVars);
// Variables can be defined inline as well.
const { data } = await createProduct({ businessId: ..., branchId: ..., categoryId: ..., name: ..., sku: ..., barcode: ..., description: ..., brand: ..., unit: ..., productType: ..., costPrice: ..., sellingPrice: ..., taxRate: ..., taxInclusive: ..., hsnCode: ..., taxClassification: ..., imageUrl: ..., variantsJson: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createProduct(dataConnect, createProductVars);

console.log(data.product_insert);

// Or, you can use the `Promise` API.
createProduct(createProductVars).then((response) => {
  const data = response.data;
  console.log(data.product_insert);
});
```

### Using `CreateProduct`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createProductRef, CreateProductVariables } from '@dataconnect/generated';

// The `CreateProduct` mutation requires an argument of type `CreateProductVariables`:
const createProductVars: CreateProductVariables = {
  businessId: ..., 
  branchId: ..., // optional
  categoryId: ..., // optional
  name: ..., 
  sku: ..., 
  barcode: ..., // optional
  description: ..., // optional
  brand: ..., // optional
  unit: ..., 
  productType: ..., 
  costPrice: ..., 
  sellingPrice: ..., 
  taxRate: ..., // optional
  taxInclusive: ..., 
  hsnCode: ..., // optional
  taxClassification: ..., 
  imageUrl: ..., // optional
  variantsJson: ..., // optional
  isActive: ..., 
};

// Call the `createProductRef()` function to get a reference to the mutation.
const ref = createProductRef(createProductVars);
// Variables can be defined inline as well.
const ref = createProductRef({ businessId: ..., branchId: ..., categoryId: ..., name: ..., sku: ..., barcode: ..., description: ..., brand: ..., unit: ..., productType: ..., costPrice: ..., sellingPrice: ..., taxRate: ..., taxInclusive: ..., hsnCode: ..., taxClassification: ..., imageUrl: ..., variantsJson: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createProductRef(dataConnect, createProductVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.product_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.product_insert);
});
```

## UpdateProduct
You can execute the `UpdateProduct` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateProduct(vars: UpdateProductVariables): MutationPromise<UpdateProductData, UpdateProductVariables>;

interface UpdateProductRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProductVariables): MutationRef<UpdateProductData, UpdateProductVariables>;
}
export const updateProductRef: UpdateProductRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateProduct(dc: DataConnect, vars: UpdateProductVariables): MutationPromise<UpdateProductData, UpdateProductVariables>;

interface UpdateProductRef {
  ...
  (dc: DataConnect, vars: UpdateProductVariables): MutationRef<UpdateProductData, UpdateProductVariables>;
}
export const updateProductRef: UpdateProductRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateProductRef:
```typescript
const name = updateProductRef.operationName;
console.log(name);
```

### Variables
The `UpdateProduct` mutation requires an argument of type `UpdateProductVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateProductVariables {
  id: UUIDString;
  branchId?: UUIDString | null;
  categoryId?: UUIDString | null;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  brand?: string | null;
  unit: string;
  productType: string;
  costPrice: number;
  sellingPrice: number;
  taxRate?: number | null;
  taxInclusive: boolean;
  hsnCode?: string | null;
  taxClassification: string;
  imageUrl?: string | null;
  variantsJson?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateProduct` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateProductData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateProductData {
  product_update?: Product_Key | null;
}
```
### Using `UpdateProduct`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateProduct, UpdateProductVariables } from '@dataconnect/generated';

// The `UpdateProduct` mutation requires an argument of type `UpdateProductVariables`:
const updateProductVars: UpdateProductVariables = {
  id: ..., 
  branchId: ..., // optional
  categoryId: ..., // optional
  name: ..., 
  sku: ..., 
  barcode: ..., // optional
  description: ..., // optional
  brand: ..., // optional
  unit: ..., 
  productType: ..., 
  costPrice: ..., 
  sellingPrice: ..., 
  taxRate: ..., // optional
  taxInclusive: ..., 
  hsnCode: ..., // optional
  taxClassification: ..., 
  imageUrl: ..., // optional
  variantsJson: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateProduct()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateProduct(updateProductVars);
// Variables can be defined inline as well.
const { data } = await updateProduct({ id: ..., branchId: ..., categoryId: ..., name: ..., sku: ..., barcode: ..., description: ..., brand: ..., unit: ..., productType: ..., costPrice: ..., sellingPrice: ..., taxRate: ..., taxInclusive: ..., hsnCode: ..., taxClassification: ..., imageUrl: ..., variantsJson: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateProduct(dataConnect, updateProductVars);

console.log(data.product_update);

// Or, you can use the `Promise` API.
updateProduct(updateProductVars).then((response) => {
  const data = response.data;
  console.log(data.product_update);
});
```

### Using `UpdateProduct`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateProductRef, UpdateProductVariables } from '@dataconnect/generated';

// The `UpdateProduct` mutation requires an argument of type `UpdateProductVariables`:
const updateProductVars: UpdateProductVariables = {
  id: ..., 
  branchId: ..., // optional
  categoryId: ..., // optional
  name: ..., 
  sku: ..., 
  barcode: ..., // optional
  description: ..., // optional
  brand: ..., // optional
  unit: ..., 
  productType: ..., 
  costPrice: ..., 
  sellingPrice: ..., 
  taxRate: ..., // optional
  taxInclusive: ..., 
  hsnCode: ..., // optional
  taxClassification: ..., 
  imageUrl: ..., // optional
  variantsJson: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateProductRef()` function to get a reference to the mutation.
const ref = updateProductRef(updateProductVars);
// Variables can be defined inline as well.
const ref = updateProductRef({ id: ..., branchId: ..., categoryId: ..., name: ..., sku: ..., barcode: ..., description: ..., brand: ..., unit: ..., productType: ..., costPrice: ..., sellingPrice: ..., taxRate: ..., taxInclusive: ..., hsnCode: ..., taxClassification: ..., imageUrl: ..., variantsJson: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateProductRef(dataConnect, updateProductVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.product_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.product_update);
});
```

## CreateSupplier
You can execute the `CreateSupplier` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createSupplier(vars: CreateSupplierVariables): MutationPromise<CreateSupplierData, CreateSupplierVariables>;

interface CreateSupplierRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateSupplierVariables): MutationRef<CreateSupplierData, CreateSupplierVariables>;
}
export const createSupplierRef: CreateSupplierRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createSupplier(dc: DataConnect, vars: CreateSupplierVariables): MutationPromise<CreateSupplierData, CreateSupplierVariables>;

interface CreateSupplierRef {
  ...
  (dc: DataConnect, vars: CreateSupplierVariables): MutationRef<CreateSupplierData, CreateSupplierVariables>;
}
export const createSupplierRef: CreateSupplierRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createSupplierRef:
```typescript
const name = createSupplierRef.operationName;
console.log(name);
```

### Variables
The `CreateSupplier` mutation requires an argument of type `CreateSupplierVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateSupplierVariables {
  businessId: UUIDString;
  branchId?: UUIDString | null;
  companyName: string;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  taxIdentifier?: string | null;
  notes?: string | null;
  isActive: boolean;
}
```
### Return Type
Recall that executing the `CreateSupplier` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateSupplierData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateSupplierData {
  supplier_insert: Supplier_Key;
}
```
### Using `CreateSupplier`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createSupplier, CreateSupplierVariables } from '@dataconnect/generated';

// The `CreateSupplier` mutation requires an argument of type `CreateSupplierVariables`:
const createSupplierVars: CreateSupplierVariables = {
  businessId: ..., 
  branchId: ..., // optional
  companyName: ..., 
  contactPerson: ..., // optional
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  country: ..., // optional
  taxIdentifier: ..., // optional
  notes: ..., // optional
  isActive: ..., 
};

// Call the `createSupplier()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createSupplier(createSupplierVars);
// Variables can be defined inline as well.
const { data } = await createSupplier({ businessId: ..., branchId: ..., companyName: ..., contactPerson: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., taxIdentifier: ..., notes: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createSupplier(dataConnect, createSupplierVars);

console.log(data.supplier_insert);

// Or, you can use the `Promise` API.
createSupplier(createSupplierVars).then((response) => {
  const data = response.data;
  console.log(data.supplier_insert);
});
```

### Using `CreateSupplier`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createSupplierRef, CreateSupplierVariables } from '@dataconnect/generated';

// The `CreateSupplier` mutation requires an argument of type `CreateSupplierVariables`:
const createSupplierVars: CreateSupplierVariables = {
  businessId: ..., 
  branchId: ..., // optional
  companyName: ..., 
  contactPerson: ..., // optional
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  country: ..., // optional
  taxIdentifier: ..., // optional
  notes: ..., // optional
  isActive: ..., 
};

// Call the `createSupplierRef()` function to get a reference to the mutation.
const ref = createSupplierRef(createSupplierVars);
// Variables can be defined inline as well.
const ref = createSupplierRef({ businessId: ..., branchId: ..., companyName: ..., contactPerson: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., taxIdentifier: ..., notes: ..., isActive: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createSupplierRef(dataConnect, createSupplierVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.supplier_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.supplier_insert);
});
```

## UpdateSupplier
You can execute the `UpdateSupplier` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateSupplier(vars: UpdateSupplierVariables): MutationPromise<UpdateSupplierData, UpdateSupplierVariables>;

interface UpdateSupplierRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateSupplierVariables): MutationRef<UpdateSupplierData, UpdateSupplierVariables>;
}
export const updateSupplierRef: UpdateSupplierRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateSupplier(dc: DataConnect, vars: UpdateSupplierVariables): MutationPromise<UpdateSupplierData, UpdateSupplierVariables>;

interface UpdateSupplierRef {
  ...
  (dc: DataConnect, vars: UpdateSupplierVariables): MutationRef<UpdateSupplierData, UpdateSupplierVariables>;
}
export const updateSupplierRef: UpdateSupplierRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateSupplierRef:
```typescript
const name = updateSupplierRef.operationName;
console.log(name);
```

### Variables
The `UpdateSupplier` mutation requires an argument of type `UpdateSupplierVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateSupplierVariables {
  id: UUIDString;
  branchId?: UUIDString | null;
  companyName: string;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  taxIdentifier?: string | null;
  notes?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateSupplier` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateSupplierData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateSupplierData {
  supplier_update?: Supplier_Key | null;
}
```
### Using `UpdateSupplier`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateSupplier, UpdateSupplierVariables } from '@dataconnect/generated';

// The `UpdateSupplier` mutation requires an argument of type `UpdateSupplierVariables`:
const updateSupplierVars: UpdateSupplierVariables = {
  id: ..., 
  branchId: ..., // optional
  companyName: ..., 
  contactPerson: ..., // optional
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  country: ..., // optional
  taxIdentifier: ..., // optional
  notes: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateSupplier()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateSupplier(updateSupplierVars);
// Variables can be defined inline as well.
const { data } = await updateSupplier({ id: ..., branchId: ..., companyName: ..., contactPerson: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., taxIdentifier: ..., notes: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateSupplier(dataConnect, updateSupplierVars);

console.log(data.supplier_update);

// Or, you can use the `Promise` API.
updateSupplier(updateSupplierVars).then((response) => {
  const data = response.data;
  console.log(data.supplier_update);
});
```

### Using `UpdateSupplier`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateSupplierRef, UpdateSupplierVariables } from '@dataconnect/generated';

// The `UpdateSupplier` mutation requires an argument of type `UpdateSupplierVariables`:
const updateSupplierVars: UpdateSupplierVariables = {
  id: ..., 
  branchId: ..., // optional
  companyName: ..., 
  contactPerson: ..., // optional
  phone: ..., 
  email: ..., // optional
  addressLine1: ..., // optional
  city: ..., // optional
  state: ..., // optional
  postalCode: ..., // optional
  country: ..., // optional
  taxIdentifier: ..., // optional
  notes: ..., // optional
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateSupplierRef()` function to get a reference to the mutation.
const ref = updateSupplierRef(updateSupplierVars);
// Variables can be defined inline as well.
const ref = updateSupplierRef({ id: ..., branchId: ..., companyName: ..., contactPerson: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., taxIdentifier: ..., notes: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateSupplierRef(dataConnect, updateSupplierVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.supplier_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.supplier_update);
});
```

## CreateGstRegistration
You can execute the `CreateGstRegistration` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createGstRegistration(vars: CreateGstRegistrationVariables): MutationPromise<CreateGstRegistrationData, CreateGstRegistrationVariables>;

interface CreateGstRegistrationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateGstRegistrationVariables): MutationRef<CreateGstRegistrationData, CreateGstRegistrationVariables>;
}
export const createGstRegistrationRef: CreateGstRegistrationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createGstRegistration(dc: DataConnect, vars: CreateGstRegistrationVariables): MutationPromise<CreateGstRegistrationData, CreateGstRegistrationVariables>;

interface CreateGstRegistrationRef {
  ...
  (dc: DataConnect, vars: CreateGstRegistrationVariables): MutationRef<CreateGstRegistrationData, CreateGstRegistrationVariables>;
}
export const createGstRegistrationRef: CreateGstRegistrationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createGstRegistrationRef:
```typescript
const name = createGstRegistrationRef.operationName;
console.log(name);
```

### Variables
The `CreateGstRegistration` mutation requires an argument of type `CreateGstRegistrationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateGstRegistrationVariables {
  businessId: UUIDString;
  gstin: string;
  legalName: string;
  registrationType: string;
  state: string;
  addressLine1: string;
  city?: string | null;
  postalCode?: string | null;
  isDefault: boolean;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `CreateGstRegistration` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateGstRegistrationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateGstRegistrationData {
  gstRegistration_insert: GstRegistration_Key;
}
```
### Using `CreateGstRegistration`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createGstRegistration, CreateGstRegistrationVariables } from '@dataconnect/generated';

// The `CreateGstRegistration` mutation requires an argument of type `CreateGstRegistrationVariables`:
const createGstRegistrationVars: CreateGstRegistrationVariables = {
  businessId: ..., 
  gstin: ..., 
  legalName: ..., 
  registrationType: ..., 
  state: ..., 
  addressLine1: ..., 
  city: ..., // optional
  postalCode: ..., // optional
  isDefault: ..., 
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `createGstRegistration()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createGstRegistration(createGstRegistrationVars);
// Variables can be defined inline as well.
const { data } = await createGstRegistration({ businessId: ..., gstin: ..., legalName: ..., registrationType: ..., state: ..., addressLine1: ..., city: ..., postalCode: ..., isDefault: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createGstRegistration(dataConnect, createGstRegistrationVars);

console.log(data.gstRegistration_insert);

// Or, you can use the `Promise` API.
createGstRegistration(createGstRegistrationVars).then((response) => {
  const data = response.data;
  console.log(data.gstRegistration_insert);
});
```

### Using `CreateGstRegistration`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createGstRegistrationRef, CreateGstRegistrationVariables } from '@dataconnect/generated';

// The `CreateGstRegistration` mutation requires an argument of type `CreateGstRegistrationVariables`:
const createGstRegistrationVars: CreateGstRegistrationVariables = {
  businessId: ..., 
  gstin: ..., 
  legalName: ..., 
  registrationType: ..., 
  state: ..., 
  addressLine1: ..., 
  city: ..., // optional
  postalCode: ..., // optional
  isDefault: ..., 
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `createGstRegistrationRef()` function to get a reference to the mutation.
const ref = createGstRegistrationRef(createGstRegistrationVars);
// Variables can be defined inline as well.
const ref = createGstRegistrationRef({ businessId: ..., gstin: ..., legalName: ..., registrationType: ..., state: ..., addressLine1: ..., city: ..., postalCode: ..., isDefault: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createGstRegistrationRef(dataConnect, createGstRegistrationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.gstRegistration_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.gstRegistration_insert);
});
```

## UpdateGstRegistration
You can execute the `UpdateGstRegistration` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateGstRegistration(vars: UpdateGstRegistrationVariables): MutationPromise<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;

interface UpdateGstRegistrationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateGstRegistrationVariables): MutationRef<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
}
export const updateGstRegistrationRef: UpdateGstRegistrationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateGstRegistration(dc: DataConnect, vars: UpdateGstRegistrationVariables): MutationPromise<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;

interface UpdateGstRegistrationRef {
  ...
  (dc: DataConnect, vars: UpdateGstRegistrationVariables): MutationRef<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
}
export const updateGstRegistrationRef: UpdateGstRegistrationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateGstRegistrationRef:
```typescript
const name = updateGstRegistrationRef.operationName;
console.log(name);
```

### Variables
The `UpdateGstRegistration` mutation requires an argument of type `UpdateGstRegistrationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateGstRegistrationVariables {
  id: UUIDString;
  gstin: string;
  legalName: string;
  registrationType: string;
  state: string;
  addressLine1: string;
  city?: string | null;
  postalCode?: string | null;
  isDefault: boolean;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateGstRegistration` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateGstRegistrationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateGstRegistrationData {
  gstRegistration_update?: GstRegistration_Key | null;
}
```
### Using `UpdateGstRegistration`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateGstRegistration, UpdateGstRegistrationVariables } from '@dataconnect/generated';

// The `UpdateGstRegistration` mutation requires an argument of type `UpdateGstRegistrationVariables`:
const updateGstRegistrationVars: UpdateGstRegistrationVariables = {
  id: ..., 
  gstin: ..., 
  legalName: ..., 
  registrationType: ..., 
  state: ..., 
  addressLine1: ..., 
  city: ..., // optional
  postalCode: ..., // optional
  isDefault: ..., 
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateGstRegistration()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateGstRegistration(updateGstRegistrationVars);
// Variables can be defined inline as well.
const { data } = await updateGstRegistration({ id: ..., gstin: ..., legalName: ..., registrationType: ..., state: ..., addressLine1: ..., city: ..., postalCode: ..., isDefault: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateGstRegistration(dataConnect, updateGstRegistrationVars);

console.log(data.gstRegistration_update);

// Or, you can use the `Promise` API.
updateGstRegistration(updateGstRegistrationVars).then((response) => {
  const data = response.data;
  console.log(data.gstRegistration_update);
});
```

### Using `UpdateGstRegistration`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateGstRegistrationRef, UpdateGstRegistrationVariables } from '@dataconnect/generated';

// The `UpdateGstRegistration` mutation requires an argument of type `UpdateGstRegistrationVariables`:
const updateGstRegistrationVars: UpdateGstRegistrationVariables = {
  id: ..., 
  gstin: ..., 
  legalName: ..., 
  registrationType: ..., 
  state: ..., 
  addressLine1: ..., 
  city: ..., // optional
  postalCode: ..., // optional
  isDefault: ..., 
  isActive: ..., 
  updatedAt: ..., 
};

// Call the `updateGstRegistrationRef()` function to get a reference to the mutation.
const ref = updateGstRegistrationRef(updateGstRegistrationVars);
// Variables can be defined inline as well.
const ref = updateGstRegistrationRef({ id: ..., gstin: ..., legalName: ..., registrationType: ..., state: ..., addressLine1: ..., city: ..., postalCode: ..., isDefault: ..., isActive: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateGstRegistrationRef(dataConnect, updateGstRegistrationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.gstRegistration_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.gstRegistration_update);
});
```

## DeleteGstRegistration
You can execute the `DeleteGstRegistration` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
deleteGstRegistration(vars: DeleteGstRegistrationVariables): MutationPromise<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;

interface DeleteGstRegistrationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteGstRegistrationVariables): MutationRef<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
}
export const deleteGstRegistrationRef: DeleteGstRegistrationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteGstRegistration(dc: DataConnect, vars: DeleteGstRegistrationVariables): MutationPromise<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;

interface DeleteGstRegistrationRef {
  ...
  (dc: DataConnect, vars: DeleteGstRegistrationVariables): MutationRef<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
}
export const deleteGstRegistrationRef: DeleteGstRegistrationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteGstRegistrationRef:
```typescript
const name = deleteGstRegistrationRef.operationName;
console.log(name);
```

### Variables
The `DeleteGstRegistration` mutation requires an argument of type `DeleteGstRegistrationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteGstRegistrationVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteGstRegistration` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteGstRegistrationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteGstRegistrationData {
  gstRegistration_delete?: GstRegistration_Key | null;
}
```
### Using `DeleteGstRegistration`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteGstRegistration, DeleteGstRegistrationVariables } from '@dataconnect/generated';

// The `DeleteGstRegistration` mutation requires an argument of type `DeleteGstRegistrationVariables`:
const deleteGstRegistrationVars: DeleteGstRegistrationVariables = {
  id: ..., 
};

// Call the `deleteGstRegistration()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteGstRegistration(deleteGstRegistrationVars);
// Variables can be defined inline as well.
const { data } = await deleteGstRegistration({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteGstRegistration(dataConnect, deleteGstRegistrationVars);

console.log(data.gstRegistration_delete);

// Or, you can use the `Promise` API.
deleteGstRegistration(deleteGstRegistrationVars).then((response) => {
  const data = response.data;
  console.log(data.gstRegistration_delete);
});
```

### Using `DeleteGstRegistration`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteGstRegistrationRef, DeleteGstRegistrationVariables } from '@dataconnect/generated';

// The `DeleteGstRegistration` mutation requires an argument of type `DeleteGstRegistrationVariables`:
const deleteGstRegistrationVars: DeleteGstRegistrationVariables = {
  id: ..., 
};

// Call the `deleteGstRegistrationRef()` function to get a reference to the mutation.
const ref = deleteGstRegistrationRef(deleteGstRegistrationVars);
// Variables can be defined inline as well.
const ref = deleteGstRegistrationRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteGstRegistrationRef(dataConnect, deleteGstRegistrationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.gstRegistration_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.gstRegistration_delete);
});
```

## DismissPlatformAnnouncement
You can execute the `DismissPlatformAnnouncement` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
dismissPlatformAnnouncement(vars: DismissPlatformAnnouncementVariables): MutationPromise<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;

interface DismissPlatformAnnouncementRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DismissPlatformAnnouncementVariables): MutationRef<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
}
export const dismissPlatformAnnouncementRef: DismissPlatformAnnouncementRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
dismissPlatformAnnouncement(dc: DataConnect, vars: DismissPlatformAnnouncementVariables): MutationPromise<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;

interface DismissPlatformAnnouncementRef {
  ...
  (dc: DataConnect, vars: DismissPlatformAnnouncementVariables): MutationRef<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
}
export const dismissPlatformAnnouncementRef: DismissPlatformAnnouncementRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the dismissPlatformAnnouncementRef:
```typescript
const name = dismissPlatformAnnouncementRef.operationName;
console.log(name);
```

### Variables
The `DismissPlatformAnnouncement` mutation requires an argument of type `DismissPlatformAnnouncementVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DismissPlatformAnnouncementVariables {
  announcementId: UUIDString;
  userId: UUIDString;
  businessId: UUIDString;
}
```
### Return Type
Recall that executing the `DismissPlatformAnnouncement` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DismissPlatformAnnouncementData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DismissPlatformAnnouncementData {
  announcementDismissal_insert: AnnouncementDismissal_Key;
}
```
### Using `DismissPlatformAnnouncement`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, dismissPlatformAnnouncement, DismissPlatformAnnouncementVariables } from '@dataconnect/generated';

// The `DismissPlatformAnnouncement` mutation requires an argument of type `DismissPlatformAnnouncementVariables`:
const dismissPlatformAnnouncementVars: DismissPlatformAnnouncementVariables = {
  announcementId: ..., 
  userId: ..., 
  businessId: ..., 
};

// Call the `dismissPlatformAnnouncement()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await dismissPlatformAnnouncement(dismissPlatformAnnouncementVars);
// Variables can be defined inline as well.
const { data } = await dismissPlatformAnnouncement({ announcementId: ..., userId: ..., businessId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await dismissPlatformAnnouncement(dataConnect, dismissPlatformAnnouncementVars);

console.log(data.announcementDismissal_insert);

// Or, you can use the `Promise` API.
dismissPlatformAnnouncement(dismissPlatformAnnouncementVars).then((response) => {
  const data = response.data;
  console.log(data.announcementDismissal_insert);
});
```

### Using `DismissPlatformAnnouncement`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, dismissPlatformAnnouncementRef, DismissPlatformAnnouncementVariables } from '@dataconnect/generated';

// The `DismissPlatformAnnouncement` mutation requires an argument of type `DismissPlatformAnnouncementVariables`:
const dismissPlatformAnnouncementVars: DismissPlatformAnnouncementVariables = {
  announcementId: ..., 
  userId: ..., 
  businessId: ..., 
};

// Call the `dismissPlatformAnnouncementRef()` function to get a reference to the mutation.
const ref = dismissPlatformAnnouncementRef(dismissPlatformAnnouncementVars);
// Variables can be defined inline as well.
const ref = dismissPlatformAnnouncementRef({ announcementId: ..., userId: ..., businessId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = dismissPlatformAnnouncementRef(dataConnect, dismissPlatformAnnouncementVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.announcementDismissal_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.announcementDismissal_insert);
});
```

## CreateOnlineShop
You can execute the `CreateOnlineShop` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createOnlineShop(vars: CreateOnlineShopVariables): MutationPromise<CreateOnlineShopData, CreateOnlineShopVariables>;

interface CreateOnlineShopRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateOnlineShopVariables): MutationRef<CreateOnlineShopData, CreateOnlineShopVariables>;
}
export const createOnlineShopRef: CreateOnlineShopRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createOnlineShop(dc: DataConnect, vars: CreateOnlineShopVariables): MutationPromise<CreateOnlineShopData, CreateOnlineShopVariables>;

interface CreateOnlineShopRef {
  ...
  (dc: DataConnect, vars: CreateOnlineShopVariables): MutationRef<CreateOnlineShopData, CreateOnlineShopVariables>;
}
export const createOnlineShopRef: CreateOnlineShopRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createOnlineShopRef:
```typescript
const name = createOnlineShopRef.operationName;
console.log(name);
```

### Variables
The `CreateOnlineShop` mutation requires an argument of type `CreateOnlineShopVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateOnlineShopVariables {
  businessId: UUIDString;
  slug: string;
  shopName: string;
  fulfillmentBranchId: UUIDString;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  deliveryConfigJson?: string | null;
}
```
### Return Type
Recall that executing the `CreateOnlineShop` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateOnlineShopData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateOnlineShopData {
  onlineShop_insert: OnlineShop_Key;
}
```
### Using `CreateOnlineShop`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createOnlineShop, CreateOnlineShopVariables } from '@dataconnect/generated';

// The `CreateOnlineShop` mutation requires an argument of type `CreateOnlineShopVariables`:
const createOnlineShopVars: CreateOnlineShopVariables = {
  businessId: ..., 
  slug: ..., 
  shopName: ..., 
  fulfillmentBranchId: ..., 
  logoUrl: ..., // optional
  bannerUrl: ..., // optional
  deliveryConfigJson: ..., // optional
};

// Call the `createOnlineShop()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createOnlineShop(createOnlineShopVars);
// Variables can be defined inline as well.
const { data } = await createOnlineShop({ businessId: ..., slug: ..., shopName: ..., fulfillmentBranchId: ..., logoUrl: ..., bannerUrl: ..., deliveryConfigJson: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createOnlineShop(dataConnect, createOnlineShopVars);

console.log(data.onlineShop_insert);

// Or, you can use the `Promise` API.
createOnlineShop(createOnlineShopVars).then((response) => {
  const data = response.data;
  console.log(data.onlineShop_insert);
});
```

### Using `CreateOnlineShop`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createOnlineShopRef, CreateOnlineShopVariables } from '@dataconnect/generated';

// The `CreateOnlineShop` mutation requires an argument of type `CreateOnlineShopVariables`:
const createOnlineShopVars: CreateOnlineShopVariables = {
  businessId: ..., 
  slug: ..., 
  shopName: ..., 
  fulfillmentBranchId: ..., 
  logoUrl: ..., // optional
  bannerUrl: ..., // optional
  deliveryConfigJson: ..., // optional
};

// Call the `createOnlineShopRef()` function to get a reference to the mutation.
const ref = createOnlineShopRef(createOnlineShopVars);
// Variables can be defined inline as well.
const ref = createOnlineShopRef({ businessId: ..., slug: ..., shopName: ..., fulfillmentBranchId: ..., logoUrl: ..., bannerUrl: ..., deliveryConfigJson: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createOnlineShopRef(dataConnect, createOnlineShopVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.onlineShop_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.onlineShop_insert);
});
```

## UpdateOnlineShop
You can execute the `UpdateOnlineShop` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateOnlineShop(vars: UpdateOnlineShopVariables): MutationPromise<UpdateOnlineShopData, UpdateOnlineShopVariables>;

interface UpdateOnlineShopRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateOnlineShopVariables): MutationRef<UpdateOnlineShopData, UpdateOnlineShopVariables>;
}
export const updateOnlineShopRef: UpdateOnlineShopRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateOnlineShop(dc: DataConnect, vars: UpdateOnlineShopVariables): MutationPromise<UpdateOnlineShopData, UpdateOnlineShopVariables>;

interface UpdateOnlineShopRef {
  ...
  (dc: DataConnect, vars: UpdateOnlineShopVariables): MutationRef<UpdateOnlineShopData, UpdateOnlineShopVariables>;
}
export const updateOnlineShopRef: UpdateOnlineShopRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateOnlineShopRef:
```typescript
const name = updateOnlineShopRef.operationName;
console.log(name);
```

### Variables
The `UpdateOnlineShop` mutation requires an argument of type `UpdateOnlineShopVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateOnlineShopVariables {
  id: UUIDString;
  slug: string;
  shopName: string;
  fulfillmentBranchId: UUIDString;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  deliveryConfigJson?: string | null;
  isEnabled: boolean;
  isPublished: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateOnlineShop` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateOnlineShopData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateOnlineShopData {
  onlineShop_update?: OnlineShop_Key | null;
}
```
### Using `UpdateOnlineShop`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateOnlineShop, UpdateOnlineShopVariables } from '@dataconnect/generated';

// The `UpdateOnlineShop` mutation requires an argument of type `UpdateOnlineShopVariables`:
const updateOnlineShopVars: UpdateOnlineShopVariables = {
  id: ..., 
  slug: ..., 
  shopName: ..., 
  fulfillmentBranchId: ..., 
  logoUrl: ..., // optional
  bannerUrl: ..., // optional
  deliveryConfigJson: ..., // optional
  isEnabled: ..., 
  isPublished: ..., 
  updatedAt: ..., 
};

// Call the `updateOnlineShop()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateOnlineShop(updateOnlineShopVars);
// Variables can be defined inline as well.
const { data } = await updateOnlineShop({ id: ..., slug: ..., shopName: ..., fulfillmentBranchId: ..., logoUrl: ..., bannerUrl: ..., deliveryConfigJson: ..., isEnabled: ..., isPublished: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateOnlineShop(dataConnect, updateOnlineShopVars);

console.log(data.onlineShop_update);

// Or, you can use the `Promise` API.
updateOnlineShop(updateOnlineShopVars).then((response) => {
  const data = response.data;
  console.log(data.onlineShop_update);
});
```

### Using `UpdateOnlineShop`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateOnlineShopRef, UpdateOnlineShopVariables } from '@dataconnect/generated';

// The `UpdateOnlineShop` mutation requires an argument of type `UpdateOnlineShopVariables`:
const updateOnlineShopVars: UpdateOnlineShopVariables = {
  id: ..., 
  slug: ..., 
  shopName: ..., 
  fulfillmentBranchId: ..., 
  logoUrl: ..., // optional
  bannerUrl: ..., // optional
  deliveryConfigJson: ..., // optional
  isEnabled: ..., 
  isPublished: ..., 
  updatedAt: ..., 
};

// Call the `updateOnlineShopRef()` function to get a reference to the mutation.
const ref = updateOnlineShopRef(updateOnlineShopVars);
// Variables can be defined inline as well.
const ref = updateOnlineShopRef({ id: ..., slug: ..., shopName: ..., fulfillmentBranchId: ..., logoUrl: ..., bannerUrl: ..., deliveryConfigJson: ..., isEnabled: ..., isPublished: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateOnlineShopRef(dataConnect, updateOnlineShopVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.onlineShop_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.onlineShop_update);
});
```

## UpdateOnlineShopStatus
You can execute the `UpdateOnlineShopStatus` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateOnlineShopStatus(vars: UpdateOnlineShopStatusVariables): MutationPromise<UpdateOnlineShopStatusData, UpdateOnlineShopStatusVariables>;

interface UpdateOnlineShopStatusRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateOnlineShopStatusVariables): MutationRef<UpdateOnlineShopStatusData, UpdateOnlineShopStatusVariables>;
}
export const updateOnlineShopStatusRef: UpdateOnlineShopStatusRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateOnlineShopStatus(dc: DataConnect, vars: UpdateOnlineShopStatusVariables): MutationPromise<UpdateOnlineShopStatusData, UpdateOnlineShopStatusVariables>;

interface UpdateOnlineShopStatusRef {
  ...
  (dc: DataConnect, vars: UpdateOnlineShopStatusVariables): MutationRef<UpdateOnlineShopStatusData, UpdateOnlineShopStatusVariables>;
}
export const updateOnlineShopStatusRef: UpdateOnlineShopStatusRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateOnlineShopStatusRef:
```typescript
const name = updateOnlineShopStatusRef.operationName;
console.log(name);
```

### Variables
The `UpdateOnlineShopStatus` mutation requires an argument of type `UpdateOnlineShopStatusVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateOnlineShopStatusVariables {
  id: UUIDString;
  isEnabled: boolean;
  isPublished: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateOnlineShopStatus` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateOnlineShopStatusData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateOnlineShopStatusData {
  onlineShop_update?: OnlineShop_Key | null;
}
```
### Using `UpdateOnlineShopStatus`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateOnlineShopStatus, UpdateOnlineShopStatusVariables } from '@dataconnect/generated';

// The `UpdateOnlineShopStatus` mutation requires an argument of type `UpdateOnlineShopStatusVariables`:
const updateOnlineShopStatusVars: UpdateOnlineShopStatusVariables = {
  id: ..., 
  isEnabled: ..., 
  isPublished: ..., 
  updatedAt: ..., 
};

// Call the `updateOnlineShopStatus()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateOnlineShopStatus(updateOnlineShopStatusVars);
// Variables can be defined inline as well.
const { data } = await updateOnlineShopStatus({ id: ..., isEnabled: ..., isPublished: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateOnlineShopStatus(dataConnect, updateOnlineShopStatusVars);

console.log(data.onlineShop_update);

// Or, you can use the `Promise` API.
updateOnlineShopStatus(updateOnlineShopStatusVars).then((response) => {
  const data = response.data;
  console.log(data.onlineShop_update);
});
```

### Using `UpdateOnlineShopStatus`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateOnlineShopStatusRef, UpdateOnlineShopStatusVariables } from '@dataconnect/generated';

// The `UpdateOnlineShopStatus` mutation requires an argument of type `UpdateOnlineShopStatusVariables`:
const updateOnlineShopStatusVars: UpdateOnlineShopStatusVariables = {
  id: ..., 
  isEnabled: ..., 
  isPublished: ..., 
  updatedAt: ..., 
};

// Call the `updateOnlineShopStatusRef()` function to get a reference to the mutation.
const ref = updateOnlineShopStatusRef(updateOnlineShopStatusVars);
// Variables can be defined inline as well.
const ref = updateOnlineShopStatusRef({ id: ..., isEnabled: ..., isPublished: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateOnlineShopStatusRef(dataConnect, updateOnlineShopStatusVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.onlineShop_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.onlineShop_update);
});
```

## PublishProduct
You can execute the `PublishProduct` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
publishProduct(vars: PublishProductVariables): MutationPromise<PublishProductData, PublishProductVariables>;

interface PublishProductRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: PublishProductVariables): MutationRef<PublishProductData, PublishProductVariables>;
}
export const publishProductRef: PublishProductRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
publishProduct(dc: DataConnect, vars: PublishProductVariables): MutationPromise<PublishProductData, PublishProductVariables>;

interface PublishProductRef {
  ...
  (dc: DataConnect, vars: PublishProductVariables): MutationRef<PublishProductData, PublishProductVariables>;
}
export const publishProductRef: PublishProductRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the publishProductRef:
```typescript
const name = publishProductRef.operationName;
console.log(name);
```

### Variables
The `PublishProduct` mutation requires an argument of type `PublishProductVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface PublishProductVariables {
  id: UUIDString;
  isPublished: boolean;
  publishedAt?: TimestampString | null;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `PublishProduct` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `PublishProductData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface PublishProductData {
  product_update?: Product_Key | null;
}
```
### Using `PublishProduct`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, publishProduct, PublishProductVariables } from '@dataconnect/generated';

// The `PublishProduct` mutation requires an argument of type `PublishProductVariables`:
const publishProductVars: PublishProductVariables = {
  id: ..., 
  isPublished: ..., 
  publishedAt: ..., // optional
  updatedAt: ..., 
};

// Call the `publishProduct()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await publishProduct(publishProductVars);
// Variables can be defined inline as well.
const { data } = await publishProduct({ id: ..., isPublished: ..., publishedAt: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await publishProduct(dataConnect, publishProductVars);

console.log(data.product_update);

// Or, you can use the `Promise` API.
publishProduct(publishProductVars).then((response) => {
  const data = response.data;
  console.log(data.product_update);
});
```

### Using `PublishProduct`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, publishProductRef, PublishProductVariables } from '@dataconnect/generated';

// The `PublishProduct` mutation requires an argument of type `PublishProductVariables`:
const publishProductVars: PublishProductVariables = {
  id: ..., 
  isPublished: ..., 
  publishedAt: ..., // optional
  updatedAt: ..., 
};

// Call the `publishProductRef()` function to get a reference to the mutation.
const ref = publishProductRef(publishProductVars);
// Variables can be defined inline as well.
const ref = publishProductRef({ id: ..., isPublished: ..., publishedAt: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = publishProductRef(dataConnect, publishProductVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.product_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.product_update);
});
```

## CreateInventoryReservation
You can execute the `CreateInventoryReservation` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createInventoryReservation(vars: CreateInventoryReservationVariables): MutationPromise<CreateInventoryReservationData, CreateInventoryReservationVariables>;

interface CreateInventoryReservationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateInventoryReservationVariables): MutationRef<CreateInventoryReservationData, CreateInventoryReservationVariables>;
}
export const createInventoryReservationRef: CreateInventoryReservationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createInventoryReservation(dc: DataConnect, vars: CreateInventoryReservationVariables): MutationPromise<CreateInventoryReservationData, CreateInventoryReservationVariables>;

interface CreateInventoryReservationRef {
  ...
  (dc: DataConnect, vars: CreateInventoryReservationVariables): MutationRef<CreateInventoryReservationData, CreateInventoryReservationVariables>;
}
export const createInventoryReservationRef: CreateInventoryReservationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createInventoryReservationRef:
```typescript
const name = createInventoryReservationRef.operationName;
console.log(name);
```

### Variables
The `CreateInventoryReservation` mutation requires an argument of type `CreateInventoryReservationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateInventoryReservationVariables {
  id: UUIDString;
  businessId: UUIDString;
  branchId: UUIDString;
  productId: UUIDString;
  saleOrderId: UUIDString;
  saleItemId: UUIDString;
  quantity: number;
  expiresAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `CreateInventoryReservation` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateInventoryReservationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateInventoryReservationData {
  inventoryReservation_insert: InventoryReservation_Key;
}
```
### Using `CreateInventoryReservation`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createInventoryReservation, CreateInventoryReservationVariables } from '@dataconnect/generated';

// The `CreateInventoryReservation` mutation requires an argument of type `CreateInventoryReservationVariables`:
const createInventoryReservationVars: CreateInventoryReservationVariables = {
  id: ..., 
  businessId: ..., 
  branchId: ..., 
  productId: ..., 
  saleOrderId: ..., 
  saleItemId: ..., 
  quantity: ..., 
  expiresAt: ..., // optional
};

// Call the `createInventoryReservation()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createInventoryReservation(createInventoryReservationVars);
// Variables can be defined inline as well.
const { data } = await createInventoryReservation({ id: ..., businessId: ..., branchId: ..., productId: ..., saleOrderId: ..., saleItemId: ..., quantity: ..., expiresAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createInventoryReservation(dataConnect, createInventoryReservationVars);

console.log(data.inventoryReservation_insert);

// Or, you can use the `Promise` API.
createInventoryReservation(createInventoryReservationVars).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservation_insert);
});
```

### Using `CreateInventoryReservation`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createInventoryReservationRef, CreateInventoryReservationVariables } from '@dataconnect/generated';

// The `CreateInventoryReservation` mutation requires an argument of type `CreateInventoryReservationVariables`:
const createInventoryReservationVars: CreateInventoryReservationVariables = {
  id: ..., 
  businessId: ..., 
  branchId: ..., 
  productId: ..., 
  saleOrderId: ..., 
  saleItemId: ..., 
  quantity: ..., 
  expiresAt: ..., // optional
};

// Call the `createInventoryReservationRef()` function to get a reference to the mutation.
const ref = createInventoryReservationRef(createInventoryReservationVars);
// Variables can be defined inline as well.
const ref = createInventoryReservationRef({ id: ..., businessId: ..., branchId: ..., productId: ..., saleOrderId: ..., saleItemId: ..., quantity: ..., expiresAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createInventoryReservationRef(dataConnect, createInventoryReservationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.inventoryReservation_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservation_insert);
});
```

## UpdateInventoryReservation
You can execute the `UpdateInventoryReservation` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateInventoryReservation(vars: UpdateInventoryReservationVariables): MutationPromise<UpdateInventoryReservationData, UpdateInventoryReservationVariables>;

interface UpdateInventoryReservationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateInventoryReservationVariables): MutationRef<UpdateInventoryReservationData, UpdateInventoryReservationVariables>;
}
export const updateInventoryReservationRef: UpdateInventoryReservationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateInventoryReservation(dc: DataConnect, vars: UpdateInventoryReservationVariables): MutationPromise<UpdateInventoryReservationData, UpdateInventoryReservationVariables>;

interface UpdateInventoryReservationRef {
  ...
  (dc: DataConnect, vars: UpdateInventoryReservationVariables): MutationRef<UpdateInventoryReservationData, UpdateInventoryReservationVariables>;
}
export const updateInventoryReservationRef: UpdateInventoryReservationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateInventoryReservationRef:
```typescript
const name = updateInventoryReservationRef.operationName;
console.log(name);
```

### Variables
The `UpdateInventoryReservation` mutation requires an argument of type `UpdateInventoryReservationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateInventoryReservationVariables {
  id: UUIDString;
  status: string;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `UpdateInventoryReservation` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateInventoryReservationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateInventoryReservationData {
  inventoryReservation_update?: InventoryReservation_Key | null;
}
```
### Using `UpdateInventoryReservation`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateInventoryReservation, UpdateInventoryReservationVariables } from '@dataconnect/generated';

// The `UpdateInventoryReservation` mutation requires an argument of type `UpdateInventoryReservationVariables`:
const updateInventoryReservationVars: UpdateInventoryReservationVariables = {
  id: ..., 
  status: ..., 
  updatedAt: ..., 
};

// Call the `updateInventoryReservation()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateInventoryReservation(updateInventoryReservationVars);
// Variables can be defined inline as well.
const { data } = await updateInventoryReservation({ id: ..., status: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateInventoryReservation(dataConnect, updateInventoryReservationVars);

console.log(data.inventoryReservation_update);

// Or, you can use the `Promise` API.
updateInventoryReservation(updateInventoryReservationVars).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservation_update);
});
```

### Using `UpdateInventoryReservation`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateInventoryReservationRef, UpdateInventoryReservationVariables } from '@dataconnect/generated';

// The `UpdateInventoryReservation` mutation requires an argument of type `UpdateInventoryReservationVariables`:
const updateInventoryReservationVars: UpdateInventoryReservationVariables = {
  id: ..., 
  status: ..., 
  updatedAt: ..., 
};

// Call the `updateInventoryReservationRef()` function to get a reference to the mutation.
const ref = updateInventoryReservationRef(updateInventoryReservationVars);
// Variables can be defined inline as well.
const ref = updateInventoryReservationRef({ id: ..., status: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateInventoryReservationRef(dataConnect, updateInventoryReservationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.inventoryReservation_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservation_update);
});
```

## ReleaseInventoryReservation
You can execute the `ReleaseInventoryReservation` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
releaseInventoryReservation(vars: ReleaseInventoryReservationVariables): MutationPromise<ReleaseInventoryReservationData, ReleaseInventoryReservationVariables>;

interface ReleaseInventoryReservationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ReleaseInventoryReservationVariables): MutationRef<ReleaseInventoryReservationData, ReleaseInventoryReservationVariables>;
}
export const releaseInventoryReservationRef: ReleaseInventoryReservationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
releaseInventoryReservation(dc: DataConnect, vars: ReleaseInventoryReservationVariables): MutationPromise<ReleaseInventoryReservationData, ReleaseInventoryReservationVariables>;

interface ReleaseInventoryReservationRef {
  ...
  (dc: DataConnect, vars: ReleaseInventoryReservationVariables): MutationRef<ReleaseInventoryReservationData, ReleaseInventoryReservationVariables>;
}
export const releaseInventoryReservationRef: ReleaseInventoryReservationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the releaseInventoryReservationRef:
```typescript
const name = releaseInventoryReservationRef.operationName;
console.log(name);
```

### Variables
The `ReleaseInventoryReservation` mutation requires an argument of type `ReleaseInventoryReservationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ReleaseInventoryReservationVariables {
  id: UUIDString;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that executing the `ReleaseInventoryReservation` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ReleaseInventoryReservationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ReleaseInventoryReservationData {
  inventoryReservation_update?: InventoryReservation_Key | null;
}
```
### Using `ReleaseInventoryReservation`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, releaseInventoryReservation, ReleaseInventoryReservationVariables } from '@dataconnect/generated';

// The `ReleaseInventoryReservation` mutation requires an argument of type `ReleaseInventoryReservationVariables`:
const releaseInventoryReservationVars: ReleaseInventoryReservationVariables = {
  id: ..., 
  updatedAt: ..., 
};

// Call the `releaseInventoryReservation()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await releaseInventoryReservation(releaseInventoryReservationVars);
// Variables can be defined inline as well.
const { data } = await releaseInventoryReservation({ id: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await releaseInventoryReservation(dataConnect, releaseInventoryReservationVars);

console.log(data.inventoryReservation_update);

// Or, you can use the `Promise` API.
releaseInventoryReservation(releaseInventoryReservationVars).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservation_update);
});
```

### Using `ReleaseInventoryReservation`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, releaseInventoryReservationRef, ReleaseInventoryReservationVariables } from '@dataconnect/generated';

// The `ReleaseInventoryReservation` mutation requires an argument of type `ReleaseInventoryReservationVariables`:
const releaseInventoryReservationVars: ReleaseInventoryReservationVariables = {
  id: ..., 
  updatedAt: ..., 
};

// Call the `releaseInventoryReservationRef()` function to get a reference to the mutation.
const ref = releaseInventoryReservationRef(releaseInventoryReservationVars);
// Variables can be defined inline as well.
const ref = releaseInventoryReservationRef({ id: ..., updatedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = releaseInventoryReservationRef(dataConnect, releaseInventoryReservationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.inventoryReservation_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.inventoryReservation_update);
});
```

