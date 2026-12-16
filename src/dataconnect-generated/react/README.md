# Generated React README
This README will guide you through the process of using the generated React SDK package for the connector `example`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

**If you're looking for the `JavaScript README`, you can find it at [`dataconnect-generated/README.md`](../README.md)**

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

You can use this generated SDK by importing from the package `@dataconnect/generated/react` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#react).

# Table of Contents
- [**Overview**](#generated-react-readme)
- [**TanStack Query Firebase & TanStack React Query**](#tanstack-query-firebase-tanstack-react-query)
  - [*Package Installation*](#installing-tanstack-query-firebase-and-tanstack-react-query-packages)
  - [*Configuring TanStack Query*](#configuring-tanstack-query)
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

# TanStack Query Firebase & TanStack React Query
This SDK provides [React](https://react.dev/) hooks generated specific to your application, for the operations found in the connector `example`. These hooks are generated using [TanStack Query Firebase](https://react-query-firebase.invertase.dev/) by our partners at Invertase, a library built on top of [TanStack React Query v5](https://tanstack.com/query/v5/docs/framework/react/overview).

***You do not need to be familiar with Tanstack Query or Tanstack Query Firebase to use this SDK.*** However, you may find it useful to learn more about them, as they will empower you as a user of this Generated React SDK.

## Installing TanStack Query Firebase and TanStack React Query Packages
In order to use the React generated SDK, you must install the `TanStack React Query` and `TanStack Query Firebase` packages.
```bash
npm i --save @tanstack/react-query @tanstack-query-firebase/react
```
```bash
npm i --save firebase@latest # Note: React has a peer dependency on ^11.3.0
```

You can also follow the installation instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#tanstack-install), or the [TanStack Query Firebase documentation](https://react-query-firebase.invertase.dev/react) and [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/installation).

## Configuring TanStack Query
In order to use the React generated SDK in your application, you must wrap your application's component tree in a `QueryClientProvider` component from TanStack React Query. None of your generated React SDK hooks will work without this provider.

```javascript
import { QueryClientProvider } from '@tanstack/react-query';

// Create a TanStack Query client instance
const queryClient = new QueryClient()

function App() {
  return (
    // Provide the client to your App
    <QueryClientProvider client={queryClient}>
      <MyApplication />
    </QueryClientProvider>
  )
}
```

To learn more about `QueryClientProvider`, see the [TanStack React Query documentation](https://tanstack.com/query/latest/docs/framework/react/quick-start) and the [TanStack Query Firebase documentation](https://invertase.docs.page/tanstack-query-firebase/react#usage).

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `example`.

You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#emulator-react-angular).

```javascript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) using the hooks provided from your generated React SDK.

# Queries

The React generated SDK provides Query hook functions that call and return [`useDataConnectQuery`](https://react-query-firebase.invertase.dev/react/data-connect/querying) hooks from TanStack Query Firebase.

Calling these hook functions will return a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and the most recent data returned by the Query, among other things. To learn more about these hooks and how to use them, see the [TanStack Query Firebase documentation](https://react-query-firebase.invertase.dev/react/data-connect/querying).

TanStack React Query caches the results of your Queries, so using the same Query hook function in multiple places in your application allows the entire application to automatically see updates to that Query's data.

Query hooks execute their Queries automatically when called, and periodically refresh, unless you change the `queryOptions` for the Query. To learn how to stop a Query from automatically executing, including how to make a query "lazy", see the [TanStack React Query documentation](https://tanstack.com/query/latest/docs/framework/react/guides/disabling-queries).

To learn more about TanStack React Query's Queries, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/queries).

## Using Query Hooks
Here's a general overview of how to use the generated Query hooks in your code:

- If the Query has no variables, the Query hook function does not require arguments.
- If the Query has any required variables, the Query hook function will require at least one argument: an object that contains all the required variables for the Query.
- If the Query has some required and some optional variables, only required variables are necessary in the variables argument object, and optional variables may be provided as well.
- If all of the Query's variables are optional, the Query hook function does not require any arguments.
- Query hook functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.
- Query hooks functions can be called with or without passing in an `options` argument of type `useDataConnectQueryOptions`. To learn more about the `options` argument, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/query-options).
  - ***Special case:***  If the Query has all optional variables and you would like to provide an `options` argument to the Query hook function without providing any variables, you must pass `undefined` where you would normally pass the Query's variables, and then may provide the `options` argument.

Below are examples of how to use the `example` connector's generated Query hook functions to execute each Query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#operations-react-angular).

## GetBusinessBySlug
You can execute the `GetBusinessBySlug` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetBusinessBySlug(dc: DataConnect, vars: GetBusinessBySlugVariables, options?: useDataConnectQueryOptions<GetBusinessBySlugData>): UseDataConnectQueryResult<GetBusinessBySlugData, GetBusinessBySlugVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetBusinessBySlug(vars: GetBusinessBySlugVariables, options?: useDataConnectQueryOptions<GetBusinessBySlugData>): UseDataConnectQueryResult<GetBusinessBySlugData, GetBusinessBySlugVariables>;
```

### Variables
The `GetBusinessBySlug` Query requires an argument of type `GetBusinessBySlugVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetBusinessBySlugVariables {
  slug: string;
}
```
### Return Type
Recall that calling the `GetBusinessBySlug` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetBusinessBySlug` Query is of type `GetBusinessBySlugData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetBusinessBySlug`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetBusinessBySlugVariables } from '@dataconnect/generated';
import { useGetBusinessBySlug } from '@dataconnect/generated/react'

export default function GetBusinessBySlugComponent() {
  // The `useGetBusinessBySlug` Query hook requires an argument of type `GetBusinessBySlugVariables`:
  const getBusinessBySlugVars: GetBusinessBySlugVariables = {
    slug: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetBusinessBySlug(getBusinessBySlugVars);
  // Variables can be defined inline as well.
  const query = useGetBusinessBySlug({ slug: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetBusinessBySlug(dataConnect, getBusinessBySlugVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetBusinessBySlug(getBusinessBySlugVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetBusinessBySlug(dataConnect, getBusinessBySlugVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.businesses);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListBranchesByBusiness
You can execute the `ListBranchesByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListBranchesByBusiness(dc: DataConnect, vars: ListBranchesByBusinessVariables, options?: useDataConnectQueryOptions<ListBranchesByBusinessData>): UseDataConnectQueryResult<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListBranchesByBusiness(vars: ListBranchesByBusinessVariables, options?: useDataConnectQueryOptions<ListBranchesByBusinessData>): UseDataConnectQueryResult<ListBranchesByBusinessData, ListBranchesByBusinessVariables>;
```

### Variables
The `ListBranchesByBusiness` Query requires an argument of type `ListBranchesByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListBranchesByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListBranchesByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListBranchesByBusiness` Query is of type `ListBranchesByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListBranchesByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListBranchesByBusinessVariables } from '@dataconnect/generated';
import { useListBranchesByBusiness } from '@dataconnect/generated/react'

export default function ListBranchesByBusinessComponent() {
  // The `useListBranchesByBusiness` Query hook requires an argument of type `ListBranchesByBusinessVariables`:
  const listBranchesByBusinessVars: ListBranchesByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListBranchesByBusiness(listBranchesByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListBranchesByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListBranchesByBusiness(dataConnect, listBranchesByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListBranchesByBusiness(listBranchesByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListBranchesByBusiness(dataConnect, listBranchesByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.branches);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetBranchById
You can execute the `GetBranchById` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetBranchById(dc: DataConnect, vars: GetBranchByIdVariables, options?: useDataConnectQueryOptions<GetBranchByIdData>): UseDataConnectQueryResult<GetBranchByIdData, GetBranchByIdVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetBranchById(vars: GetBranchByIdVariables, options?: useDataConnectQueryOptions<GetBranchByIdData>): UseDataConnectQueryResult<GetBranchByIdData, GetBranchByIdVariables>;
```

### Variables
The `GetBranchById` Query requires an argument of type `GetBranchByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetBranchByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetBranchById` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetBranchById` Query is of type `GetBranchByIdData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetBranchById`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetBranchByIdVariables } from '@dataconnect/generated';
import { useGetBranchById } from '@dataconnect/generated/react'

export default function GetBranchByIdComponent() {
  // The `useGetBranchById` Query hook requires an argument of type `GetBranchByIdVariables`:
  const getBranchByIdVars: GetBranchByIdVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetBranchById(getBranchByIdVars);
  // Variables can be defined inline as well.
  const query = useGetBranchById({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetBranchById(dataConnect, getBranchByIdVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetBranchById(getBranchByIdVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetBranchById(dataConnect, getBranchByIdVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.branch);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetBranchByCode
You can execute the `GetBranchByCode` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetBranchByCode(dc: DataConnect, vars: GetBranchByCodeVariables, options?: useDataConnectQueryOptions<GetBranchByCodeData>): UseDataConnectQueryResult<GetBranchByCodeData, GetBranchByCodeVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetBranchByCode(vars: GetBranchByCodeVariables, options?: useDataConnectQueryOptions<GetBranchByCodeData>): UseDataConnectQueryResult<GetBranchByCodeData, GetBranchByCodeVariables>;
```

### Variables
The `GetBranchByCode` Query requires an argument of type `GetBranchByCodeVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetBranchByCodeVariables {
  businessId: UUIDString;
  code: string;
}
```
### Return Type
Recall that calling the `GetBranchByCode` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetBranchByCode` Query is of type `GetBranchByCodeData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface GetBranchByCodeData {
  branches: ({
    id: UUIDString;
    businessId: UUIDString;
    code: string;
  } & Branch_Key)[];
}
```

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetBranchByCode`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetBranchByCodeVariables } from '@dataconnect/generated';
import { useGetBranchByCode } from '@dataconnect/generated/react'

export default function GetBranchByCodeComponent() {
  // The `useGetBranchByCode` Query hook requires an argument of type `GetBranchByCodeVariables`:
  const getBranchByCodeVars: GetBranchByCodeVariables = {
    businessId: ..., 
    code: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetBranchByCode(getBranchByCodeVars);
  // Variables can be defined inline as well.
  const query = useGetBranchByCode({ businessId: ..., code: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetBranchByCode(dataConnect, getBranchByCodeVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetBranchByCode(getBranchByCodeVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetBranchByCode(dataConnect, getBranchByCodeVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.branches);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListMembershipsByBusiness
You can execute the `ListMembershipsByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListMembershipsByBusiness(dc: DataConnect, vars: ListMembershipsByBusinessVariables, options?: useDataConnectQueryOptions<ListMembershipsByBusinessData>): UseDataConnectQueryResult<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListMembershipsByBusiness(vars: ListMembershipsByBusinessVariables, options?: useDataConnectQueryOptions<ListMembershipsByBusinessData>): UseDataConnectQueryResult<ListMembershipsByBusinessData, ListMembershipsByBusinessVariables>;
```

### Variables
The `ListMembershipsByBusiness` Query requires an argument of type `ListMembershipsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListMembershipsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListMembershipsByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListMembershipsByBusiness` Query is of type `ListMembershipsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListMembershipsByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListMembershipsByBusinessVariables } from '@dataconnect/generated';
import { useListMembershipsByBusiness } from '@dataconnect/generated/react'

export default function ListMembershipsByBusinessComponent() {
  // The `useListMembershipsByBusiness` Query hook requires an argument of type `ListMembershipsByBusinessVariables`:
  const listMembershipsByBusinessVars: ListMembershipsByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListMembershipsByBusiness(listMembershipsByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListMembershipsByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListMembershipsByBusiness(dataConnect, listMembershipsByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListMembershipsByBusiness(listMembershipsByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListMembershipsByBusiness(dataConnect, listMembershipsByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.businessMemberships);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetUserProfileByAuthUid
You can execute the `GetUserProfileByAuthUid` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetUserProfileByAuthUid(dc: DataConnect, vars: GetUserProfileByAuthUidVariables, options?: useDataConnectQueryOptions<GetUserProfileByAuthUidData>): UseDataConnectQueryResult<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetUserProfileByAuthUid(vars: GetUserProfileByAuthUidVariables, options?: useDataConnectQueryOptions<GetUserProfileByAuthUidData>): UseDataConnectQueryResult<GetUserProfileByAuthUidData, GetUserProfileByAuthUidVariables>;
```

### Variables
The `GetUserProfileByAuthUid` Query requires an argument of type `GetUserProfileByAuthUidVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetUserProfileByAuthUidVariables {
  authUid: string;
}
```
### Return Type
Recall that calling the `GetUserProfileByAuthUid` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetUserProfileByAuthUid` Query is of type `GetUserProfileByAuthUidData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetUserProfileByAuthUid`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetUserProfileByAuthUidVariables } from '@dataconnect/generated';
import { useGetUserProfileByAuthUid } from '@dataconnect/generated/react'

export default function GetUserProfileByAuthUidComponent() {
  // The `useGetUserProfileByAuthUid` Query hook requires an argument of type `GetUserProfileByAuthUidVariables`:
  const getUserProfileByAuthUidVars: GetUserProfileByAuthUidVariables = {
    authUid: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetUserProfileByAuthUid(getUserProfileByAuthUidVars);
  // Variables can be defined inline as well.
  const query = useGetUserProfileByAuthUid({ authUid: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetUserProfileByAuthUid(dataConnect, getUserProfileByAuthUidVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetUserProfileByAuthUid(getUserProfileByAuthUidVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetUserProfileByAuthUid(dataConnect, getUserProfileByAuthUidVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.userProfiles);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetUserProfileByPhone
You can execute the `GetUserProfileByPhone` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetUserProfileByPhone(dc: DataConnect, vars: GetUserProfileByPhoneVariables, options?: useDataConnectQueryOptions<GetUserProfileByPhoneData>): UseDataConnectQueryResult<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetUserProfileByPhone(vars: GetUserProfileByPhoneVariables, options?: useDataConnectQueryOptions<GetUserProfileByPhoneData>): UseDataConnectQueryResult<GetUserProfileByPhoneData, GetUserProfileByPhoneVariables>;
```

### Variables
The `GetUserProfileByPhone` Query requires an argument of type `GetUserProfileByPhoneVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetUserProfileByPhoneVariables {
  phone: string;
}
```
### Return Type
Recall that calling the `GetUserProfileByPhone` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetUserProfileByPhone` Query is of type `GetUserProfileByPhoneData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetUserProfileByPhone`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetUserProfileByPhoneVariables } from '@dataconnect/generated';
import { useGetUserProfileByPhone } from '@dataconnect/generated/react'

export default function GetUserProfileByPhoneComponent() {
  // The `useGetUserProfileByPhone` Query hook requires an argument of type `GetUserProfileByPhoneVariables`:
  const getUserProfileByPhoneVars: GetUserProfileByPhoneVariables = {
    phone: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetUserProfileByPhone(getUserProfileByPhoneVars);
  // Variables can be defined inline as well.
  const query = useGetUserProfileByPhone({ phone: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetUserProfileByPhone(dataConnect, getUserProfileByPhoneVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetUserProfileByPhone(getUserProfileByPhoneVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetUserProfileByPhone(dataConnect, getUserProfileByPhoneVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.userProfiles);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListMembershipsByUser
You can execute the `ListMembershipsByUser` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListMembershipsByUser(dc: DataConnect, vars: ListMembershipsByUserVariables, options?: useDataConnectQueryOptions<ListMembershipsByUserData>): UseDataConnectQueryResult<ListMembershipsByUserData, ListMembershipsByUserVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListMembershipsByUser(vars: ListMembershipsByUserVariables, options?: useDataConnectQueryOptions<ListMembershipsByUserData>): UseDataConnectQueryResult<ListMembershipsByUserData, ListMembershipsByUserVariables>;
```

### Variables
The `ListMembershipsByUser` Query requires an argument of type `ListMembershipsByUserVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListMembershipsByUserVariables {
  userId: UUIDString;
}
```
### Return Type
Recall that calling the `ListMembershipsByUser` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListMembershipsByUser` Query is of type `ListMembershipsByUserData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListMembershipsByUser`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListMembershipsByUserVariables } from '@dataconnect/generated';
import { useListMembershipsByUser } from '@dataconnect/generated/react'

export default function ListMembershipsByUserComponent() {
  // The `useListMembershipsByUser` Query hook requires an argument of type `ListMembershipsByUserVariables`:
  const listMembershipsByUserVars: ListMembershipsByUserVariables = {
    userId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListMembershipsByUser(listMembershipsByUserVars);
  // Variables can be defined inline as well.
  const query = useListMembershipsByUser({ userId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListMembershipsByUser(dataConnect, listMembershipsByUserVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListMembershipsByUser(listMembershipsByUserVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListMembershipsByUser(dataConnect, listMembershipsByUserVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.businessMemberships);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListUserRolesByMembership
You can execute the `ListUserRolesByMembership` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListUserRolesByMembership(dc: DataConnect, vars: ListUserRolesByMembershipVariables, options?: useDataConnectQueryOptions<ListUserRolesByMembershipData>): UseDataConnectQueryResult<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListUserRolesByMembership(vars: ListUserRolesByMembershipVariables, options?: useDataConnectQueryOptions<ListUserRolesByMembershipData>): UseDataConnectQueryResult<ListUserRolesByMembershipData, ListUserRolesByMembershipVariables>;
```

### Variables
The `ListUserRolesByMembership` Query requires an argument of type `ListUserRolesByMembershipVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListUserRolesByMembershipVariables {
  membershipId: UUIDString;
}
```
### Return Type
Recall that calling the `ListUserRolesByMembership` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListUserRolesByMembership` Query is of type `ListUserRolesByMembershipData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListUserRolesByMembership`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListUserRolesByMembershipVariables } from '@dataconnect/generated';
import { useListUserRolesByMembership } from '@dataconnect/generated/react'

export default function ListUserRolesByMembershipComponent() {
  // The `useListUserRolesByMembership` Query hook requires an argument of type `ListUserRolesByMembershipVariables`:
  const listUserRolesByMembershipVars: ListUserRolesByMembershipVariables = {
    membershipId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListUserRolesByMembership(listUserRolesByMembershipVars);
  // Variables can be defined inline as well.
  const query = useListUserRolesByMembership({ membershipId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListUserRolesByMembership(dataConnect, listUserRolesByMembershipVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListUserRolesByMembership(listUserRolesByMembershipVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListUserRolesByMembership(dataConnect, listUserRolesByMembershipVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.userRoles);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetSubscriptionByBusiness
You can execute the `GetSubscriptionByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetSubscriptionByBusiness(dc: DataConnect, vars: GetSubscriptionByBusinessVariables, options?: useDataConnectQueryOptions<GetSubscriptionByBusinessData>): UseDataConnectQueryResult<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetSubscriptionByBusiness(vars: GetSubscriptionByBusinessVariables, options?: useDataConnectQueryOptions<GetSubscriptionByBusinessData>): UseDataConnectQueryResult<GetSubscriptionByBusinessData, GetSubscriptionByBusinessVariables>;
```

### Variables
The `GetSubscriptionByBusiness` Query requires an argument of type `GetSubscriptionByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetSubscriptionByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `GetSubscriptionByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetSubscriptionByBusiness` Query is of type `GetSubscriptionByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetSubscriptionByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetSubscriptionByBusinessVariables } from '@dataconnect/generated';
import { useGetSubscriptionByBusiness } from '@dataconnect/generated/react'

export default function GetSubscriptionByBusinessComponent() {
  // The `useGetSubscriptionByBusiness` Query hook requires an argument of type `GetSubscriptionByBusinessVariables`:
  const getSubscriptionByBusinessVars: GetSubscriptionByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetSubscriptionByBusiness(getSubscriptionByBusinessVars);
  // Variables can be defined inline as well.
  const query = useGetSubscriptionByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetSubscriptionByBusiness(dataConnect, getSubscriptionByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetSubscriptionByBusiness(getSubscriptionByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetSubscriptionByBusiness(dataConnect, getSubscriptionByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.businessSubscriptions);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetBusinessDetails
You can execute the `GetBusinessDetails` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetBusinessDetails(dc: DataConnect, vars: GetBusinessDetailsVariables, options?: useDataConnectQueryOptions<GetBusinessDetailsData>): UseDataConnectQueryResult<GetBusinessDetailsData, GetBusinessDetailsVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetBusinessDetails(vars: GetBusinessDetailsVariables, options?: useDataConnectQueryOptions<GetBusinessDetailsData>): UseDataConnectQueryResult<GetBusinessDetailsData, GetBusinessDetailsVariables>;
```

### Variables
The `GetBusinessDetails` Query requires an argument of type `GetBusinessDetailsVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetBusinessDetailsVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetBusinessDetails` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetBusinessDetails` Query is of type `GetBusinessDetailsData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetBusinessDetails`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetBusinessDetailsVariables } from '@dataconnect/generated';
import { useGetBusinessDetails } from '@dataconnect/generated/react'

export default function GetBusinessDetailsComponent() {
  // The `useGetBusinessDetails` Query hook requires an argument of type `GetBusinessDetailsVariables`:
  const getBusinessDetailsVars: GetBusinessDetailsVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetBusinessDetails(getBusinessDetailsVars);
  // Variables can be defined inline as well.
  const query = useGetBusinessDetails({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetBusinessDetails(dataConnect, getBusinessDetailsVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetBusinessDetails(getBusinessDetailsVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetBusinessDetails(dataConnect, getBusinessDetailsVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.business);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListCustomersByBusiness
You can execute the `ListCustomersByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListCustomersByBusiness(dc: DataConnect, vars: ListCustomersByBusinessVariables, options?: useDataConnectQueryOptions<ListCustomersByBusinessData>): UseDataConnectQueryResult<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListCustomersByBusiness(vars: ListCustomersByBusinessVariables, options?: useDataConnectQueryOptions<ListCustomersByBusinessData>): UseDataConnectQueryResult<ListCustomersByBusinessData, ListCustomersByBusinessVariables>;
```

### Variables
The `ListCustomersByBusiness` Query requires an argument of type `ListCustomersByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListCustomersByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListCustomersByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListCustomersByBusiness` Query is of type `ListCustomersByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListCustomersByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListCustomersByBusinessVariables } from '@dataconnect/generated';
import { useListCustomersByBusiness } from '@dataconnect/generated/react'

export default function ListCustomersByBusinessComponent() {
  // The `useListCustomersByBusiness` Query hook requires an argument of type `ListCustomersByBusinessVariables`:
  const listCustomersByBusinessVars: ListCustomersByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListCustomersByBusiness(listCustomersByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListCustomersByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListCustomersByBusiness(dataConnect, listCustomersByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListCustomersByBusiness(listCustomersByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListCustomersByBusiness(dataConnect, listCustomersByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.customers);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetCustomerById
You can execute the `GetCustomerById` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetCustomerById(dc: DataConnect, vars: GetCustomerByIdVariables, options?: useDataConnectQueryOptions<GetCustomerByIdData>): UseDataConnectQueryResult<GetCustomerByIdData, GetCustomerByIdVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetCustomerById(vars: GetCustomerByIdVariables, options?: useDataConnectQueryOptions<GetCustomerByIdData>): UseDataConnectQueryResult<GetCustomerByIdData, GetCustomerByIdVariables>;
```

### Variables
The `GetCustomerById` Query requires an argument of type `GetCustomerByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetCustomerByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetCustomerById` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetCustomerById` Query is of type `GetCustomerByIdData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetCustomerById`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetCustomerByIdVariables } from '@dataconnect/generated';
import { useGetCustomerById } from '@dataconnect/generated/react'

export default function GetCustomerByIdComponent() {
  // The `useGetCustomerById` Query hook requires an argument of type `GetCustomerByIdVariables`:
  const getCustomerByIdVars: GetCustomerByIdVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetCustomerById(getCustomerByIdVars);
  // Variables can be defined inline as well.
  const query = useGetCustomerById({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetCustomerById(dataConnect, getCustomerByIdVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetCustomerById(getCustomerByIdVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetCustomerById(dataConnect, getCustomerByIdVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.customer);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListProductCategoriesByBusiness
You can execute the `ListProductCategoriesByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListProductCategoriesByBusiness(dc: DataConnect, vars: ListProductCategoriesByBusinessVariables, options?: useDataConnectQueryOptions<ListProductCategoriesByBusinessData>): UseDataConnectQueryResult<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListProductCategoriesByBusiness(vars: ListProductCategoriesByBusinessVariables, options?: useDataConnectQueryOptions<ListProductCategoriesByBusinessData>): UseDataConnectQueryResult<ListProductCategoriesByBusinessData, ListProductCategoriesByBusinessVariables>;
```

### Variables
The `ListProductCategoriesByBusiness` Query requires an argument of type `ListProductCategoriesByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListProductCategoriesByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListProductCategoriesByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListProductCategoriesByBusiness` Query is of type `ListProductCategoriesByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListProductCategoriesByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListProductCategoriesByBusinessVariables } from '@dataconnect/generated';
import { useListProductCategoriesByBusiness } from '@dataconnect/generated/react'

export default function ListProductCategoriesByBusinessComponent() {
  // The `useListProductCategoriesByBusiness` Query hook requires an argument of type `ListProductCategoriesByBusinessVariables`:
  const listProductCategoriesByBusinessVars: ListProductCategoriesByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListProductCategoriesByBusiness(listProductCategoriesByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListProductCategoriesByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListProductCategoriesByBusiness(dataConnect, listProductCategoriesByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListProductCategoriesByBusiness(listProductCategoriesByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListProductCategoriesByBusiness(dataConnect, listProductCategoriesByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.productCategories);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListProductsByBusiness
You can execute the `ListProductsByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListProductsByBusiness(dc: DataConnect, vars: ListProductsByBusinessVariables, options?: useDataConnectQueryOptions<ListProductsByBusinessData>): UseDataConnectQueryResult<ListProductsByBusinessData, ListProductsByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListProductsByBusiness(vars: ListProductsByBusinessVariables, options?: useDataConnectQueryOptions<ListProductsByBusinessData>): UseDataConnectQueryResult<ListProductsByBusinessData, ListProductsByBusinessVariables>;
```

### Variables
The `ListProductsByBusiness` Query requires an argument of type `ListProductsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListProductsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListProductsByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListProductsByBusiness` Query is of type `ListProductsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListProductsByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListProductsByBusinessVariables } from '@dataconnect/generated';
import { useListProductsByBusiness } from '@dataconnect/generated/react'

export default function ListProductsByBusinessComponent() {
  // The `useListProductsByBusiness` Query hook requires an argument of type `ListProductsByBusinessVariables`:
  const listProductsByBusinessVars: ListProductsByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListProductsByBusiness(listProductsByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListProductsByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListProductsByBusiness(dataConnect, listProductsByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListProductsByBusiness(listProductsByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListProductsByBusiness(dataConnect, listProductsByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.products);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetProductById
You can execute the `GetProductById` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetProductById(dc: DataConnect, vars: GetProductByIdVariables, options?: useDataConnectQueryOptions<GetProductByIdData>): UseDataConnectQueryResult<GetProductByIdData, GetProductByIdVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetProductById(vars: GetProductByIdVariables, options?: useDataConnectQueryOptions<GetProductByIdData>): UseDataConnectQueryResult<GetProductByIdData, GetProductByIdVariables>;
```

### Variables
The `GetProductById` Query requires an argument of type `GetProductByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetProductByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetProductById` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetProductById` Query is of type `GetProductByIdData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetProductById`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetProductByIdVariables } from '@dataconnect/generated';
import { useGetProductById } from '@dataconnect/generated/react'

export default function GetProductByIdComponent() {
  // The `useGetProductById` Query hook requires an argument of type `GetProductByIdVariables`:
  const getProductByIdVars: GetProductByIdVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetProductById(getProductByIdVars);
  // Variables can be defined inline as well.
  const query = useGetProductById({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetProductById(dataConnect, getProductByIdVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetProductById(getProductByIdVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetProductById(dataConnect, getProductByIdVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.product);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListSuppliersByBusiness
You can execute the `ListSuppliersByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListSuppliersByBusiness(dc: DataConnect, vars: ListSuppliersByBusinessVariables, options?: useDataConnectQueryOptions<ListSuppliersByBusinessData>): UseDataConnectQueryResult<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListSuppliersByBusiness(vars: ListSuppliersByBusinessVariables, options?: useDataConnectQueryOptions<ListSuppliersByBusinessData>): UseDataConnectQueryResult<ListSuppliersByBusinessData, ListSuppliersByBusinessVariables>;
```

### Variables
The `ListSuppliersByBusiness` Query requires an argument of type `ListSuppliersByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListSuppliersByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListSuppliersByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListSuppliersByBusiness` Query is of type `ListSuppliersByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListSuppliersByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListSuppliersByBusinessVariables } from '@dataconnect/generated';
import { useListSuppliersByBusiness } from '@dataconnect/generated/react'

export default function ListSuppliersByBusinessComponent() {
  // The `useListSuppliersByBusiness` Query hook requires an argument of type `ListSuppliersByBusinessVariables`:
  const listSuppliersByBusinessVars: ListSuppliersByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListSuppliersByBusiness(listSuppliersByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListSuppliersByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListSuppliersByBusiness(dataConnect, listSuppliersByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListSuppliersByBusiness(listSuppliersByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListSuppliersByBusiness(dataConnect, listSuppliersByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.suppliers);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetSupplierById
You can execute the `GetSupplierById` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetSupplierById(dc: DataConnect, vars: GetSupplierByIdVariables, options?: useDataConnectQueryOptions<GetSupplierByIdData>): UseDataConnectQueryResult<GetSupplierByIdData, GetSupplierByIdVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetSupplierById(vars: GetSupplierByIdVariables, options?: useDataConnectQueryOptions<GetSupplierByIdData>): UseDataConnectQueryResult<GetSupplierByIdData, GetSupplierByIdVariables>;
```

### Variables
The `GetSupplierById` Query requires an argument of type `GetSupplierByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetSupplierByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetSupplierById` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetSupplierById` Query is of type `GetSupplierByIdData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetSupplierById`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetSupplierByIdVariables } from '@dataconnect/generated';
import { useGetSupplierById } from '@dataconnect/generated/react'

export default function GetSupplierByIdComponent() {
  // The `useGetSupplierById` Query hook requires an argument of type `GetSupplierByIdVariables`:
  const getSupplierByIdVars: GetSupplierByIdVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetSupplierById(getSupplierByIdVars);
  // Variables can be defined inline as well.
  const query = useGetSupplierById({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetSupplierById(dataConnect, getSupplierByIdVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetSupplierById(getSupplierByIdVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetSupplierById(dataConnect, getSupplierByIdVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.supplier);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListGstRegistrationsByBusiness
You can execute the `ListGstRegistrationsByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListGstRegistrationsByBusiness(dc: DataConnect, vars: ListGstRegistrationsByBusinessVariables, options?: useDataConnectQueryOptions<ListGstRegistrationsByBusinessData>): UseDataConnectQueryResult<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListGstRegistrationsByBusiness(vars: ListGstRegistrationsByBusinessVariables, options?: useDataConnectQueryOptions<ListGstRegistrationsByBusinessData>): UseDataConnectQueryResult<ListGstRegistrationsByBusinessData, ListGstRegistrationsByBusinessVariables>;
```

### Variables
The `ListGstRegistrationsByBusiness` Query requires an argument of type `ListGstRegistrationsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListGstRegistrationsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListGstRegistrationsByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListGstRegistrationsByBusiness` Query is of type `ListGstRegistrationsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListGstRegistrationsByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListGstRegistrationsByBusinessVariables } from '@dataconnect/generated';
import { useListGstRegistrationsByBusiness } from '@dataconnect/generated/react'

export default function ListGstRegistrationsByBusinessComponent() {
  // The `useListGstRegistrationsByBusiness` Query hook requires an argument of type `ListGstRegistrationsByBusinessVariables`:
  const listGstRegistrationsByBusinessVars: ListGstRegistrationsByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListGstRegistrationsByBusiness(listGstRegistrationsByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListGstRegistrationsByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListGstRegistrationsByBusiness(dataConnect, listGstRegistrationsByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListGstRegistrationsByBusiness(listGstRegistrationsByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListGstRegistrationsByBusiness(dataConnect, listGstRegistrationsByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.gstRegistrations);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListSupportTickets
You can execute the `ListSupportTickets` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListSupportTickets(dc: DataConnect, options?: useDataConnectQueryOptions<ListSupportTicketsData>): UseDataConnectQueryResult<ListSupportTicketsData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListSupportTickets(options?: useDataConnectQueryOptions<ListSupportTicketsData>): UseDataConnectQueryResult<ListSupportTicketsData, undefined>;
```

### Variables
The `ListSupportTickets` Query has no variables.
### Return Type
Recall that calling the `ListSupportTickets` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListSupportTickets` Query is of type `ListSupportTicketsData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListSupportTickets`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';
import { useListSupportTickets } from '@dataconnect/generated/react'

export default function ListSupportTicketsComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListSupportTickets();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListSupportTickets(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListSupportTickets(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListSupportTickets(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.supportTickets);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListSupportTicketsByBusiness
You can execute the `ListSupportTicketsByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListSupportTicketsByBusiness(dc: DataConnect, vars: ListSupportTicketsByBusinessVariables, options?: useDataConnectQueryOptions<ListSupportTicketsByBusinessData>): UseDataConnectQueryResult<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListSupportTicketsByBusiness(vars: ListSupportTicketsByBusinessVariables, options?: useDataConnectQueryOptions<ListSupportTicketsByBusinessData>): UseDataConnectQueryResult<ListSupportTicketsByBusinessData, ListSupportTicketsByBusinessVariables>;
```

### Variables
The `ListSupportTicketsByBusiness` Query requires an argument of type `ListSupportTicketsByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListSupportTicketsByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `ListSupportTicketsByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListSupportTicketsByBusiness` Query is of type `ListSupportTicketsByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListSupportTicketsByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListSupportTicketsByBusinessVariables } from '@dataconnect/generated';
import { useListSupportTicketsByBusiness } from '@dataconnect/generated/react'

export default function ListSupportTicketsByBusinessComponent() {
  // The `useListSupportTicketsByBusiness` Query hook requires an argument of type `ListSupportTicketsByBusinessVariables`:
  const listSupportTicketsByBusinessVars: ListSupportTicketsByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListSupportTicketsByBusiness(listSupportTicketsByBusinessVars);
  // Variables can be defined inline as well.
  const query = useListSupportTicketsByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListSupportTicketsByBusiness(dataConnect, listSupportTicketsByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListSupportTicketsByBusiness(listSupportTicketsByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListSupportTicketsByBusiness(dataConnect, listSupportTicketsByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.supportTickets);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListSupportTicketMessages
You can execute the `ListSupportTicketMessages` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListSupportTicketMessages(dc: DataConnect, vars: ListSupportTicketMessagesVariables, options?: useDataConnectQueryOptions<ListSupportTicketMessagesData>): UseDataConnectQueryResult<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListSupportTicketMessages(vars: ListSupportTicketMessagesVariables, options?: useDataConnectQueryOptions<ListSupportTicketMessagesData>): UseDataConnectQueryResult<ListSupportTicketMessagesData, ListSupportTicketMessagesVariables>;
```

### Variables
The `ListSupportTicketMessages` Query requires an argument of type `ListSupportTicketMessagesVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListSupportTicketMessagesVariables {
  ticketId: UUIDString;
}
```
### Return Type
Recall that calling the `ListSupportTicketMessages` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListSupportTicketMessages` Query is of type `ListSupportTicketMessagesData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListSupportTicketMessages`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListSupportTicketMessagesVariables } from '@dataconnect/generated';
import { useListSupportTicketMessages } from '@dataconnect/generated/react'

export default function ListSupportTicketMessagesComponent() {
  // The `useListSupportTicketMessages` Query hook requires an argument of type `ListSupportTicketMessagesVariables`:
  const listSupportTicketMessagesVars: ListSupportTicketMessagesVariables = {
    ticketId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListSupportTicketMessages(listSupportTicketMessagesVars);
  // Variables can be defined inline as well.
  const query = useListSupportTicketMessages({ ticketId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListSupportTicketMessages(dataConnect, listSupportTicketMessagesVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListSupportTicketMessages(listSupportTicketMessagesVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListSupportTicketMessages(dataConnect, listSupportTicketMessagesVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.supportTicketMessages);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListPlatformAnnouncements
You can execute the `ListPlatformAnnouncements` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListPlatformAnnouncements(dc: DataConnect, options?: useDataConnectQueryOptions<ListPlatformAnnouncementsData>): UseDataConnectQueryResult<ListPlatformAnnouncementsData, undefined>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListPlatformAnnouncements(options?: useDataConnectQueryOptions<ListPlatformAnnouncementsData>): UseDataConnectQueryResult<ListPlatformAnnouncementsData, undefined>;
```

### Variables
The `ListPlatformAnnouncements` Query has no variables.
### Return Type
Recall that calling the `ListPlatformAnnouncements` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListPlatformAnnouncements` Query is of type `ListPlatformAnnouncementsData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListPlatformAnnouncements`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';
import { useListPlatformAnnouncements } from '@dataconnect/generated/react'

export default function ListPlatformAnnouncementsComponent() {
  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListPlatformAnnouncements();

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListPlatformAnnouncements(dataConnect);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListPlatformAnnouncements(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListPlatformAnnouncements(dataConnect, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.platformAnnouncements);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListAnnouncementDismissalsForUser
You can execute the `ListAnnouncementDismissalsForUser` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListAnnouncementDismissalsForUser(dc: DataConnect, vars: ListAnnouncementDismissalsForUserVariables, options?: useDataConnectQueryOptions<ListAnnouncementDismissalsForUserData>): UseDataConnectQueryResult<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListAnnouncementDismissalsForUser(vars: ListAnnouncementDismissalsForUserVariables, options?: useDataConnectQueryOptions<ListAnnouncementDismissalsForUserData>): UseDataConnectQueryResult<ListAnnouncementDismissalsForUserData, ListAnnouncementDismissalsForUserVariables>;
```

### Variables
The `ListAnnouncementDismissalsForUser` Query requires an argument of type `ListAnnouncementDismissalsForUserVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListAnnouncementDismissalsForUserVariables {
  businessId: UUIDString;
  userId: UUIDString;
}
```
### Return Type
Recall that calling the `ListAnnouncementDismissalsForUser` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListAnnouncementDismissalsForUser` Query is of type `ListAnnouncementDismissalsForUserData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListAnnouncementDismissalsForUser`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListAnnouncementDismissalsForUserVariables } from '@dataconnect/generated';
import { useListAnnouncementDismissalsForUser } from '@dataconnect/generated/react'

export default function ListAnnouncementDismissalsForUserComponent() {
  // The `useListAnnouncementDismissalsForUser` Query hook requires an argument of type `ListAnnouncementDismissalsForUserVariables`:
  const listAnnouncementDismissalsForUserVars: ListAnnouncementDismissalsForUserVariables = {
    businessId: ..., 
    userId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListAnnouncementDismissalsForUser(listAnnouncementDismissalsForUserVars);
  // Variables can be defined inline as well.
  const query = useListAnnouncementDismissalsForUser({ businessId: ..., userId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListAnnouncementDismissalsForUser(dataConnect, listAnnouncementDismissalsForUserVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListAnnouncementDismissalsForUser(listAnnouncementDismissalsForUserVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListAnnouncementDismissalsForUser(dataConnect, listAnnouncementDismissalsForUserVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.announcementDismissals);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetOnlineShopByBusiness
You can execute the `GetOnlineShopByBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetOnlineShopByBusiness(dc: DataConnect, vars: GetOnlineShopByBusinessVariables, options?: useDataConnectQueryOptions<GetOnlineShopByBusinessData>): UseDataConnectQueryResult<GetOnlineShopByBusinessData, GetOnlineShopByBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetOnlineShopByBusiness(vars: GetOnlineShopByBusinessVariables, options?: useDataConnectQueryOptions<GetOnlineShopByBusinessData>): UseDataConnectQueryResult<GetOnlineShopByBusinessData, GetOnlineShopByBusinessVariables>;
```

### Variables
The `GetOnlineShopByBusiness` Query requires an argument of type `GetOnlineShopByBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetOnlineShopByBusinessVariables {
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `GetOnlineShopByBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetOnlineShopByBusiness` Query is of type `GetOnlineShopByBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetOnlineShopByBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetOnlineShopByBusinessVariables } from '@dataconnect/generated';
import { useGetOnlineShopByBusiness } from '@dataconnect/generated/react'

export default function GetOnlineShopByBusinessComponent() {
  // The `useGetOnlineShopByBusiness` Query hook requires an argument of type `GetOnlineShopByBusinessVariables`:
  const getOnlineShopByBusinessVars: GetOnlineShopByBusinessVariables = {
    businessId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetOnlineShopByBusiness(getOnlineShopByBusinessVars);
  // Variables can be defined inline as well.
  const query = useGetOnlineShopByBusiness({ businessId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetOnlineShopByBusiness(dataConnect, getOnlineShopByBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineShopByBusiness(getOnlineShopByBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineShopByBusiness(dataConnect, getOnlineShopByBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.onlineShops);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetOnlineShopBySlug
You can execute the `GetOnlineShopBySlug` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetOnlineShopBySlug(dc: DataConnect, vars: GetOnlineShopBySlugVariables, options?: useDataConnectQueryOptions<GetOnlineShopBySlugData>): UseDataConnectQueryResult<GetOnlineShopBySlugData, GetOnlineShopBySlugVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetOnlineShopBySlug(vars: GetOnlineShopBySlugVariables, options?: useDataConnectQueryOptions<GetOnlineShopBySlugData>): UseDataConnectQueryResult<GetOnlineShopBySlugData, GetOnlineShopBySlugVariables>;
```

### Variables
The `GetOnlineShopBySlug` Query requires an argument of type `GetOnlineShopBySlugVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetOnlineShopBySlugVariables {
  slug: string;
}
```
### Return Type
Recall that calling the `GetOnlineShopBySlug` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetOnlineShopBySlug` Query is of type `GetOnlineShopBySlugData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetOnlineShopBySlug`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetOnlineShopBySlugVariables } from '@dataconnect/generated';
import { useGetOnlineShopBySlug } from '@dataconnect/generated/react'

export default function GetOnlineShopBySlugComponent() {
  // The `useGetOnlineShopBySlug` Query hook requires an argument of type `GetOnlineShopBySlugVariables`:
  const getOnlineShopBySlugVars: GetOnlineShopBySlugVariables = {
    slug: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetOnlineShopBySlug(getOnlineShopBySlugVars);
  // Variables can be defined inline as well.
  const query = useGetOnlineShopBySlug({ slug: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetOnlineShopBySlug(dataConnect, getOnlineShopBySlugVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineShopBySlug(getOnlineShopBySlugVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineShopBySlug(dataConnect, getOnlineShopBySlugVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.onlineShops);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ListPublishedProductsForShop
You can execute the `ListPublishedProductsForShop` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useListPublishedProductsForShop(dc: DataConnect, vars: ListPublishedProductsForShopVariables, options?: useDataConnectQueryOptions<ListPublishedProductsForShopData>): UseDataConnectQueryResult<ListPublishedProductsForShopData, ListPublishedProductsForShopVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useListPublishedProductsForShop(vars: ListPublishedProductsForShopVariables, options?: useDataConnectQueryOptions<ListPublishedProductsForShopData>): UseDataConnectQueryResult<ListPublishedProductsForShopData, ListPublishedProductsForShopVariables>;
```

### Variables
The `ListPublishedProductsForShop` Query requires an argument of type `ListPublishedProductsForShopVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ListPublishedProductsForShopVariables {
  businessId: UUIDString;
  categoryId?: UUIDString | null;
}
```
### Return Type
Recall that calling the `ListPublishedProductsForShop` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `ListPublishedProductsForShop` Query is of type `ListPublishedProductsForShopData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `ListPublishedProductsForShop`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ListPublishedProductsForShopVariables } from '@dataconnect/generated';
import { useListPublishedProductsForShop } from '@dataconnect/generated/react'

export default function ListPublishedProductsForShopComponent() {
  // The `useListPublishedProductsForShop` Query hook requires an argument of type `ListPublishedProductsForShopVariables`:
  const listPublishedProductsForShopVars: ListPublishedProductsForShopVariables = {
    businessId: ..., 
    categoryId: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useListPublishedProductsForShop(listPublishedProductsForShopVars);
  // Variables can be defined inline as well.
  const query = useListPublishedProductsForShop({ businessId: ..., categoryId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useListPublishedProductsForShop(dataConnect, listPublishedProductsForShopVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useListPublishedProductsForShop(listPublishedProductsForShopVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useListPublishedProductsForShop(dataConnect, listPublishedProductsForShopVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.products);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetPublishedProductById
You can execute the `GetPublishedProductById` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetPublishedProductById(dc: DataConnect, vars: GetPublishedProductByIdVariables, options?: useDataConnectQueryOptions<GetPublishedProductByIdData>): UseDataConnectQueryResult<GetPublishedProductByIdData, GetPublishedProductByIdVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetPublishedProductById(vars: GetPublishedProductByIdVariables, options?: useDataConnectQueryOptions<GetPublishedProductByIdData>): UseDataConnectQueryResult<GetPublishedProductByIdData, GetPublishedProductByIdVariables>;
```

### Variables
The `GetPublishedProductById` Query requires an argument of type `GetPublishedProductByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetPublishedProductByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetPublishedProductById` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetPublishedProductById` Query is of type `GetPublishedProductByIdData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetPublishedProductById`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetPublishedProductByIdVariables } from '@dataconnect/generated';
import { useGetPublishedProductById } from '@dataconnect/generated/react'

export default function GetPublishedProductByIdComponent() {
  // The `useGetPublishedProductById` Query hook requires an argument of type `GetPublishedProductByIdVariables`:
  const getPublishedProductByIdVars: GetPublishedProductByIdVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetPublishedProductById(getPublishedProductByIdVars);
  // Variables can be defined inline as well.
  const query = useGetPublishedProductById({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetPublishedProductById(dataConnect, getPublishedProductByIdVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetPublishedProductById(getPublishedProductByIdVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetPublishedProductById(dataConnect, getPublishedProductByIdVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.product);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetInventoryForShop
You can execute the `GetInventoryForShop` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetInventoryForShop(dc: DataConnect, vars: GetInventoryForShopVariables, options?: useDataConnectQueryOptions<GetInventoryForShopData>): UseDataConnectQueryResult<GetInventoryForShopData, GetInventoryForShopVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetInventoryForShop(vars: GetInventoryForShopVariables, options?: useDataConnectQueryOptions<GetInventoryForShopData>): UseDataConnectQueryResult<GetInventoryForShopData, GetInventoryForShopVariables>;
```

### Variables
The `GetInventoryForShop` Query requires an argument of type `GetInventoryForShopVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetInventoryForShopVariables {
  businessId: UUIDString;
  branchId: UUIDString;
}
```
### Return Type
Recall that calling the `GetInventoryForShop` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetInventoryForShop` Query is of type `GetInventoryForShopData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetInventoryForShop`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetInventoryForShopVariables } from '@dataconnect/generated';
import { useGetInventoryForShop } from '@dataconnect/generated/react'

export default function GetInventoryForShopComponent() {
  // The `useGetInventoryForShop` Query hook requires an argument of type `GetInventoryForShopVariables`:
  const getInventoryForShopVars: GetInventoryForShopVariables = {
    businessId: ..., 
    branchId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetInventoryForShop(getInventoryForShopVars);
  // Variables can be defined inline as well.
  const query = useGetInventoryForShop({ businessId: ..., branchId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetInventoryForShop(dataConnect, getInventoryForShopVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetInventoryForShop(getInventoryForShopVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetInventoryForShop(dataConnect, getInventoryForShopVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.inventoryItems);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetOnlineOrdersForBusiness
You can execute the `GetOnlineOrdersForBusiness` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetOnlineOrdersForBusiness(dc: DataConnect, vars: GetOnlineOrdersForBusinessVariables, options?: useDataConnectQueryOptions<GetOnlineOrdersForBusinessData>): UseDataConnectQueryResult<GetOnlineOrdersForBusinessData, GetOnlineOrdersForBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetOnlineOrdersForBusiness(vars: GetOnlineOrdersForBusinessVariables, options?: useDataConnectQueryOptions<GetOnlineOrdersForBusinessData>): UseDataConnectQueryResult<GetOnlineOrdersForBusinessData, GetOnlineOrdersForBusinessVariables>;
```

### Variables
The `GetOnlineOrdersForBusiness` Query requires an argument of type `GetOnlineOrdersForBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetOnlineOrdersForBusinessVariables {
  businessId: UUIDString;
  status?: string | null;
}
```
### Return Type
Recall that calling the `GetOnlineOrdersForBusiness` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetOnlineOrdersForBusiness` Query is of type `GetOnlineOrdersForBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetOnlineOrdersForBusiness`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetOnlineOrdersForBusinessVariables } from '@dataconnect/generated';
import { useGetOnlineOrdersForBusiness } from '@dataconnect/generated/react'

export default function GetOnlineOrdersForBusinessComponent() {
  // The `useGetOnlineOrdersForBusiness` Query hook requires an argument of type `GetOnlineOrdersForBusinessVariables`:
  const getOnlineOrdersForBusinessVars: GetOnlineOrdersForBusinessVariables = {
    businessId: ..., 
    status: ..., // optional
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetOnlineOrdersForBusiness(getOnlineOrdersForBusinessVars);
  // Variables can be defined inline as well.
  const query = useGetOnlineOrdersForBusiness({ businessId: ..., status: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetOnlineOrdersForBusiness(dataConnect, getOnlineOrdersForBusinessVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineOrdersForBusiness(getOnlineOrdersForBusinessVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineOrdersForBusiness(dataConnect, getOnlineOrdersForBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.saleOrders);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetOnlineOrderById
You can execute the `GetOnlineOrderById` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetOnlineOrderById(dc: DataConnect, vars: GetOnlineOrderByIdVariables, options?: useDataConnectQueryOptions<GetOnlineOrderByIdData>): UseDataConnectQueryResult<GetOnlineOrderByIdData, GetOnlineOrderByIdVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetOnlineOrderById(vars: GetOnlineOrderByIdVariables, options?: useDataConnectQueryOptions<GetOnlineOrderByIdData>): UseDataConnectQueryResult<GetOnlineOrderByIdData, GetOnlineOrderByIdVariables>;
```

### Variables
The `GetOnlineOrderById` Query requires an argument of type `GetOnlineOrderByIdVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetOnlineOrderByIdVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `GetOnlineOrderById` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetOnlineOrderById` Query is of type `GetOnlineOrderByIdData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetOnlineOrderById`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetOnlineOrderByIdVariables } from '@dataconnect/generated';
import { useGetOnlineOrderById } from '@dataconnect/generated/react'

export default function GetOnlineOrderByIdComponent() {
  // The `useGetOnlineOrderById` Query hook requires an argument of type `GetOnlineOrderByIdVariables`:
  const getOnlineOrderByIdVars: GetOnlineOrderByIdVariables = {
    id: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetOnlineOrderById(getOnlineOrderByIdVars);
  // Variables can be defined inline as well.
  const query = useGetOnlineOrderById({ id: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetOnlineOrderById(dataConnect, getOnlineOrderByIdVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineOrderById(getOnlineOrderByIdVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetOnlineOrderById(dataConnect, getOnlineOrderByIdVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.saleOrder);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## GetInventoryReservationsForOrder
You can execute the `GetInventoryReservationsForOrder` Query using the following Query hook function, which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts):

```javascript
useGetInventoryReservationsForOrder(dc: DataConnect, vars: GetInventoryReservationsForOrderVariables, options?: useDataConnectQueryOptions<GetInventoryReservationsForOrderData>): UseDataConnectQueryResult<GetInventoryReservationsForOrderData, GetInventoryReservationsForOrderVariables>;
```
You can also pass in a `DataConnect` instance to the Query hook function.
```javascript
useGetInventoryReservationsForOrder(vars: GetInventoryReservationsForOrderVariables, options?: useDataConnectQueryOptions<GetInventoryReservationsForOrderData>): UseDataConnectQueryResult<GetInventoryReservationsForOrderData, GetInventoryReservationsForOrderVariables>;
```

### Variables
The `GetInventoryReservationsForOrder` Query requires an argument of type `GetInventoryReservationsForOrderVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface GetInventoryReservationsForOrderVariables {
  saleOrderId: UUIDString;
}
```
### Return Type
Recall that calling the `GetInventoryReservationsForOrder` Query hook function returns a `UseQueryResult` object. This object holds the state of your Query, including whether the Query is loading, has completed, or has succeeded/failed, and any data returned by the Query, among other things.

To check the status of a Query, use the `UseQueryResult.status` field. You can also check for pending / success / error status using the `UseQueryResult.isPending`, `UseQueryResult.isSuccess`, and `UseQueryResult.isError` fields.

To access the data returned by a Query, use the `UseQueryResult.data` field. The data for the `GetInventoryReservationsForOrder` Query is of type `GetInventoryReservationsForOrderData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseQueryResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useQuery).

### Using `GetInventoryReservationsForOrder`'s Query hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, GetInventoryReservationsForOrderVariables } from '@dataconnect/generated';
import { useGetInventoryReservationsForOrder } from '@dataconnect/generated/react'

export default function GetInventoryReservationsForOrderComponent() {
  // The `useGetInventoryReservationsForOrder` Query hook requires an argument of type `GetInventoryReservationsForOrderVariables`:
  const getInventoryReservationsForOrderVars: GetInventoryReservationsForOrderVariables = {
    saleOrderId: ..., 
  };

  // You don't have to do anything to "execute" the Query.
  // Call the Query hook function to get a `UseQueryResult` object which holds the state of your Query.
  const query = useGetInventoryReservationsForOrder(getInventoryReservationsForOrderVars);
  // Variables can be defined inline as well.
  const query = useGetInventoryReservationsForOrder({ saleOrderId: ..., });

  // You can also pass in a `DataConnect` instance to the Query hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const query = useGetInventoryReservationsForOrder(dataConnect, getInventoryReservationsForOrderVars);

  // You can also pass in a `useDataConnectQueryOptions` object to the Query hook function.
  const options = { staleTime: 5 * 1000 };
  const query = useGetInventoryReservationsForOrder(getInventoryReservationsForOrderVars, options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectQueryOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = { staleTime: 5 * 1000 };
  const query = useGetInventoryReservationsForOrder(dataConnect, getInventoryReservationsForOrderVars, options);

  // Then, you can render your component dynamically based on the status of the Query.
  if (query.isPending) {
    return <div>Loading...</div>;
  }

  if (query.isError) {
    return <div>Error: {query.error.message}</div>;
  }

  // If the Query is successful, you can access the data returned using the `UseQueryResult.data` field.
  if (query.isSuccess) {
    console.log(query.data.inventoryReservations);
  }
  return <div>Query execution {query.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

# Mutations

The React generated SDK provides Mutations hook functions that call and return [`useDataConnectMutation`](https://react-query-firebase.invertase.dev/react/data-connect/mutations) hooks from TanStack Query Firebase.

Calling these hook functions will return a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, and the most recent data returned by the Mutation, among other things. To learn more about these hooks and how to use them, see the [TanStack Query Firebase documentation](https://react-query-firebase.invertase.dev/react/data-connect/mutations).

Mutation hooks do not execute their Mutations automatically when called. Rather, after calling the Mutation hook function and getting a `UseMutationResult` object, you must call the `UseMutationResult.mutate()` function to execute the Mutation.

To learn more about TanStack React Query's Mutations, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/mutations).

## Using Mutation Hooks
Here's a general overview of how to use the generated Mutation hooks in your code:

- Mutation hook functions are not called with the arguments to the Mutation. Instead, arguments are passed to `UseMutationResult.mutate()`.
- If the Mutation has no variables, the `mutate()` function does not require arguments.
- If the Mutation has any required variables, the `mutate()` function will require at least one argument: an object that contains all the required variables for the Mutation.
- If the Mutation has some required and some optional variables, only required variables are necessary in the variables argument object, and optional variables may be provided as well.
- If all of the Mutation's variables are optional, the Mutation hook function does not require any arguments.
- Mutation hook functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.
- Mutation hooks also accept an `options` argument of type `useDataConnectMutationOptions`. To learn more about the `options` argument, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/guides/mutations#mutation-side-effects).
  - `UseMutationResult.mutate()` also accepts an `options` argument of type `useDataConnectMutationOptions`.
  - ***Special case:*** If the Mutation has no arguments (or all optional arguments and you wish to provide none), and you want to pass `options` to `UseMutationResult.mutate()`, you must pass `undefined` where you would normally pass the Mutation's arguments, and then may provide the options argument.

Below are examples of how to use the `example` connector's generated Mutation hook functions to execute each Mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#operations-react-angular).

## CreateBusiness
You can execute the `CreateBusiness` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateBusiness(options?: useDataConnectMutationOptions<CreateBusinessData, FirebaseError, CreateBusinessVariables>): UseDataConnectMutationResult<CreateBusinessData, CreateBusinessVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateBusiness(dc: DataConnect, options?: useDataConnectMutationOptions<CreateBusinessData, FirebaseError, CreateBusinessVariables>): UseDataConnectMutationResult<CreateBusinessData, CreateBusinessVariables>;
```

### Variables
The `CreateBusiness` Mutation requires an argument of type `CreateBusinessVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateBusinessVariables {
  name: string;
  slug: string;
  email: string;
  currency?: string | null;
}
```
### Return Type
Recall that calling the `CreateBusiness` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateBusiness` Mutation is of type `CreateBusinessData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateBusinessData {
  business_insert: Business_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateBusiness`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateBusinessVariables } from '@dataconnect/generated';
import { useCreateBusiness } from '@dataconnect/generated/react'

export default function CreateBusinessComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateBusiness();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateBusiness(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateBusiness(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateBusiness(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateBusiness` Mutation requires an argument of type `CreateBusinessVariables`:
  const createBusinessVars: CreateBusinessVariables = {
    name: ..., 
    slug: ..., 
    email: ..., 
    currency: ..., // optional
  };
  mutation.mutate(createBusinessVars);
  // Variables can be defined inline as well.
  mutation.mutate({ name: ..., slug: ..., email: ..., currency: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createBusinessVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.business_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateBranch
You can execute the `CreateBranch` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateBranch(options?: useDataConnectMutationOptions<CreateBranchData, FirebaseError, CreateBranchVariables>): UseDataConnectMutationResult<CreateBranchData, CreateBranchVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateBranch(dc: DataConnect, options?: useDataConnectMutationOptions<CreateBranchData, FirebaseError, CreateBranchVariables>): UseDataConnectMutationResult<CreateBranchData, CreateBranchVariables>;
```

### Variables
The `CreateBranch` Mutation requires an argument of type `CreateBranchVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateBranch` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateBranch` Mutation is of type `CreateBranchData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateBranchData {
  branch_insert: Branch_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateBranch`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateBranchVariables } from '@dataconnect/generated';
import { useCreateBranch } from '@dataconnect/generated/react'

export default function CreateBranchComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateBranch();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateBranch(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateBranch(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateBranch(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateBranch` Mutation requires an argument of type `CreateBranchVariables`:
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
  mutation.mutate(createBranchVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., name: ..., code: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., operatingHours: ..., isActive: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createBranchVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.branch_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateBranch
You can execute the `UpdateBranch` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateBranch(options?: useDataConnectMutationOptions<UpdateBranchData, FirebaseError, UpdateBranchVariables>): UseDataConnectMutationResult<UpdateBranchData, UpdateBranchVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateBranch(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateBranchData, FirebaseError, UpdateBranchVariables>): UseDataConnectMutationResult<UpdateBranchData, UpdateBranchVariables>;
```

### Variables
The `UpdateBranch` Mutation requires an argument of type `UpdateBranchVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateBranch` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateBranch` Mutation is of type `UpdateBranchData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateBranchData {
  branch_update?: Branch_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateBranch`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateBranchVariables } from '@dataconnect/generated';
import { useUpdateBranch } from '@dataconnect/generated/react'

export default function UpdateBranchComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateBranch();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateBranch(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateBranch(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateBranch(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateBranch` Mutation requires an argument of type `UpdateBranchVariables`:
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
  mutation.mutate(updateBranchVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., name: ..., code: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., operatingHours: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateBranchVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.branch_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateUserProfile
You can execute the `CreateUserProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateUserProfile(options?: useDataConnectMutationOptions<CreateUserProfileData, FirebaseError, CreateUserProfileVariables>): UseDataConnectMutationResult<CreateUserProfileData, CreateUserProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateUserProfile(dc: DataConnect, options?: useDataConnectMutationOptions<CreateUserProfileData, FirebaseError, CreateUserProfileVariables>): UseDataConnectMutationResult<CreateUserProfileData, CreateUserProfileVariables>;
```

### Variables
The `CreateUserProfile` Mutation requires an argument of type `CreateUserProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateUserProfileVariables {
  authUid: string;
  email?: string | null;
  phone?: string | null;
  fullName: string;
}
```
### Return Type
Recall that calling the `CreateUserProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateUserProfile` Mutation is of type `CreateUserProfileData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateUserProfileData {
  userProfile_insert: UserProfile_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateUserProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateUserProfileVariables } from '@dataconnect/generated';
import { useCreateUserProfile } from '@dataconnect/generated/react'

export default function CreateUserProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateUserProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateUserProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateUserProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateUserProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateUserProfile` Mutation requires an argument of type `CreateUserProfileVariables`:
  const createUserProfileVars: CreateUserProfileVariables = {
    authUid: ..., 
    email: ..., // optional
    phone: ..., // optional
    fullName: ..., 
  };
  mutation.mutate(createUserProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ authUid: ..., email: ..., phone: ..., fullName: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createUserProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.userProfile_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateRole
You can execute the `CreateRole` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateRole(options?: useDataConnectMutationOptions<CreateRoleData, FirebaseError, CreateRoleVariables>): UseDataConnectMutationResult<CreateRoleData, CreateRoleVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateRole(dc: DataConnect, options?: useDataConnectMutationOptions<CreateRoleData, FirebaseError, CreateRoleVariables>): UseDataConnectMutationResult<CreateRoleData, CreateRoleVariables>;
```

### Variables
The `CreateRole` Mutation requires an argument of type `CreateRoleVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateRoleVariables {
  businessId?: UUIDString | null;
  code: string;
  name: string;
  isSystem?: boolean | null;
}
```
### Return Type
Recall that calling the `CreateRole` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateRole` Mutation is of type `CreateRoleData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateRoleData {
  role_insert: Role_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateRole`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateRoleVariables } from '@dataconnect/generated';
import { useCreateRole } from '@dataconnect/generated/react'

export default function CreateRoleComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateRole();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateRole(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateRole(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateRole(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateRole` Mutation requires an argument of type `CreateRoleVariables`:
  const createRoleVars: CreateRoleVariables = {
    businessId: ..., // optional
    code: ..., 
    name: ..., 
    isSystem: ..., // optional
  };
  mutation.mutate(createRoleVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., code: ..., name: ..., isSystem: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createRoleVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.role_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateBusinessMembership
You can execute the `CreateBusinessMembership` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateBusinessMembership(options?: useDataConnectMutationOptions<CreateBusinessMembershipData, FirebaseError, CreateBusinessMembershipVariables>): UseDataConnectMutationResult<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateBusinessMembership(dc: DataConnect, options?: useDataConnectMutationOptions<CreateBusinessMembershipData, FirebaseError, CreateBusinessMembershipVariables>): UseDataConnectMutationResult<CreateBusinessMembershipData, CreateBusinessMembershipVariables>;
```

### Variables
The `CreateBusinessMembership` Mutation requires an argument of type `CreateBusinessMembershipVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateBusinessMembershipVariables {
  businessId: UUIDString;
  userId: UUIDString;
  branchId?: UUIDString | null;
}
```
### Return Type
Recall that calling the `CreateBusinessMembership` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateBusinessMembership` Mutation is of type `CreateBusinessMembershipData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateBusinessMembershipData {
  businessMembership_insert: BusinessMembership_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateBusinessMembership`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateBusinessMembershipVariables } from '@dataconnect/generated';
import { useCreateBusinessMembership } from '@dataconnect/generated/react'

export default function CreateBusinessMembershipComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateBusinessMembership();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateBusinessMembership(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateBusinessMembership(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateBusinessMembership(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateBusinessMembership` Mutation requires an argument of type `CreateBusinessMembershipVariables`:
  const createBusinessMembershipVars: CreateBusinessMembershipVariables = {
    businessId: ..., 
    userId: ..., 
    branchId: ..., // optional
  };
  mutation.mutate(createBusinessMembershipVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., userId: ..., branchId: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createBusinessMembershipVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.businessMembership_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateUserRole
You can execute the `CreateUserRole` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateUserRole(options?: useDataConnectMutationOptions<CreateUserRoleData, FirebaseError, CreateUserRoleVariables>): UseDataConnectMutationResult<CreateUserRoleData, CreateUserRoleVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateUserRole(dc: DataConnect, options?: useDataConnectMutationOptions<CreateUserRoleData, FirebaseError, CreateUserRoleVariables>): UseDataConnectMutationResult<CreateUserRoleData, CreateUserRoleVariables>;
```

### Variables
The `CreateUserRole` Mutation requires an argument of type `CreateUserRoleVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateUserRoleVariables {
  businessId: UUIDString;
  membershipId: UUIDString;
  userId: UUIDString;
  roleId: UUIDString;
  branchId?: UUIDString | null;
}
```
### Return Type
Recall that calling the `CreateUserRole` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateUserRole` Mutation is of type `CreateUserRoleData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateUserRoleData {
  userRole_insert: UserRole_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateUserRole`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateUserRoleVariables } from '@dataconnect/generated';
import { useCreateUserRole } from '@dataconnect/generated/react'

export default function CreateUserRoleComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateUserRole();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateUserRole(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateUserRole(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateUserRole(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateUserRole` Mutation requires an argument of type `CreateUserRoleVariables`:
  const createUserRoleVars: CreateUserRoleVariables = {
    businessId: ..., 
    membershipId: ..., 
    userId: ..., 
    roleId: ..., 
    branchId: ..., // optional
  };
  mutation.mutate(createUserRoleVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., membershipId: ..., userId: ..., roleId: ..., branchId: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createUserRoleVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.userRole_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateUserLastLogin
You can execute the `UpdateUserLastLogin` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateUserLastLogin(options?: useDataConnectMutationOptions<UpdateUserLastLoginData, FirebaseError, UpdateUserLastLoginVariables>): UseDataConnectMutationResult<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateUserLastLogin(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateUserLastLoginData, FirebaseError, UpdateUserLastLoginVariables>): UseDataConnectMutationResult<UpdateUserLastLoginData, UpdateUserLastLoginVariables>;
```

### Variables
The `UpdateUserLastLogin` Mutation requires an argument of type `UpdateUserLastLoginVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateUserLastLoginVariables {
  id: UUIDString;
  lastLoginAt: TimestampString;
}
```
### Return Type
Recall that calling the `UpdateUserLastLogin` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateUserLastLogin` Mutation is of type `UpdateUserLastLoginData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateUserLastLoginData {
  userProfile_update?: UserProfile_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateUserLastLogin`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateUserLastLoginVariables } from '@dataconnect/generated';
import { useUpdateUserLastLogin } from '@dataconnect/generated/react'

export default function UpdateUserLastLoginComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateUserLastLogin();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateUserLastLogin(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateUserLastLogin(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateUserLastLogin(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateUserLastLogin` Mutation requires an argument of type `UpdateUserLastLoginVariables`:
  const updateUserLastLoginVars: UpdateUserLastLoginVariables = {
    id: ..., 
    lastLoginAt: ..., 
  };
  mutation.mutate(updateUserLastLoginVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., lastLoginAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateUserLastLoginVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.userProfile_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## RegisterBusinessOwner
You can execute the `RegisterBusinessOwner` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useRegisterBusinessOwner(options?: useDataConnectMutationOptions<RegisterBusinessOwnerData, FirebaseError, RegisterBusinessOwnerVariables>): UseDataConnectMutationResult<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useRegisterBusinessOwner(dc: DataConnect, options?: useDataConnectMutationOptions<RegisterBusinessOwnerData, FirebaseError, RegisterBusinessOwnerVariables>): UseDataConnectMutationResult<RegisterBusinessOwnerData, RegisterBusinessOwnerVariables>;
```

### Variables
The `RegisterBusinessOwner` Mutation requires an argument of type `RegisterBusinessOwnerVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `RegisterBusinessOwner` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `RegisterBusinessOwner` Mutation is of type `RegisterBusinessOwnerData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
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

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `RegisterBusinessOwner`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, RegisterBusinessOwnerVariables } from '@dataconnect/generated';
import { useRegisterBusinessOwner } from '@dataconnect/generated/react'

export default function RegisterBusinessOwnerComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useRegisterBusinessOwner();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useRegisterBusinessOwner(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useRegisterBusinessOwner(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useRegisterBusinessOwner(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useRegisterBusinessOwner` Mutation requires an argument of type `RegisterBusinessOwnerVariables`:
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
  mutation.mutate(registerBusinessOwnerVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., businessName: ..., businessSlug: ..., businessEmail: ..., businessPhone: ..., businessType: ..., currency: ..., taxIdentifier: ..., branchId: ..., branchName: ..., branchCode: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., userId: ..., authUid: ..., ownerEmail: ..., ownerPhone: ..., ownerFullName: ..., roleId: ..., membershipId: ..., planCode: ..., billingCycle: ..., subscriptionStatus: ..., maxBranches: ..., maxUsers: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(registerBusinessOwnerVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.business_insert);
    console.log(mutation.data.branch_insert);
    console.log(mutation.data.userProfile_insert);
    console.log(mutation.data.role_insert);
    console.log(mutation.data.businessMembership_insert);
    console.log(mutation.data.userRole_insert);
    console.log(mutation.data.businessSubscription_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateBusinessProfile
You can execute the `UpdateBusinessProfile` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateBusinessProfile(options?: useDataConnectMutationOptions<UpdateBusinessProfileData, FirebaseError, UpdateBusinessProfileVariables>): UseDataConnectMutationResult<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateBusinessProfile(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateBusinessProfileData, FirebaseError, UpdateBusinessProfileVariables>): UseDataConnectMutationResult<UpdateBusinessProfileData, UpdateBusinessProfileVariables>;
```

### Variables
The `UpdateBusinessProfile` Mutation requires an argument of type `UpdateBusinessProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateBusinessProfile` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateBusinessProfile` Mutation is of type `UpdateBusinessProfileData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateBusinessProfileData {
  business_update?: Business_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateBusinessProfile`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateBusinessProfileVariables } from '@dataconnect/generated';
import { useUpdateBusinessProfile } from '@dataconnect/generated/react'

export default function UpdateBusinessProfileComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateBusinessProfile();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateBusinessProfile(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateBusinessProfile(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateBusinessProfile(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateBusinessProfile` Mutation requires an argument of type `UpdateBusinessProfileVariables`:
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
  mutation.mutate(updateBusinessProfileVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., name: ..., businessType: ..., description: ..., logoUrl: ..., email: ..., phone: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., timezone: ..., currency: ..., taxIdentifier: ..., taxRate: ..., operatingHours: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateBusinessProfileVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.business_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateCustomer
You can execute the `CreateCustomer` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateCustomer(options?: useDataConnectMutationOptions<CreateCustomerData, FirebaseError, CreateCustomerVariables>): UseDataConnectMutationResult<CreateCustomerData, CreateCustomerVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateCustomer(dc: DataConnect, options?: useDataConnectMutationOptions<CreateCustomerData, FirebaseError, CreateCustomerVariables>): UseDataConnectMutationResult<CreateCustomerData, CreateCustomerVariables>;
```

### Variables
The `CreateCustomer` Mutation requires an argument of type `CreateCustomerVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateCustomer` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateCustomer` Mutation is of type `CreateCustomerData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateCustomerData {
  customer_insert: Customer_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateCustomer`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateCustomerVariables } from '@dataconnect/generated';
import { useCreateCustomer } from '@dataconnect/generated/react'

export default function CreateCustomerComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateCustomer();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateCustomer(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateCustomer(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateCustomer(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateCustomer` Mutation requires an argument of type `CreateCustomerVariables`:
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
  mutation.mutate(createCustomerVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., branchId: ..., fullName: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., segment: ..., loyaltyTier: ..., loyaltyPoints: ..., notes: ..., isActive: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createCustomerVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.customer_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateCustomer
You can execute the `UpdateCustomer` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateCustomer(options?: useDataConnectMutationOptions<UpdateCustomerData, FirebaseError, UpdateCustomerVariables>): UseDataConnectMutationResult<UpdateCustomerData, UpdateCustomerVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateCustomer(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateCustomerData, FirebaseError, UpdateCustomerVariables>): UseDataConnectMutationResult<UpdateCustomerData, UpdateCustomerVariables>;
```

### Variables
The `UpdateCustomer` Mutation requires an argument of type `UpdateCustomerVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateCustomer` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateCustomer` Mutation is of type `UpdateCustomerData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateCustomerData {
  customer_update?: Customer_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateCustomer`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateCustomerVariables } from '@dataconnect/generated';
import { useUpdateCustomer } from '@dataconnect/generated/react'

export default function UpdateCustomerComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateCustomer();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateCustomer(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateCustomer(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateCustomer(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateCustomer` Mutation requires an argument of type `UpdateCustomerVariables`:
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
  mutation.mutate(updateCustomerVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., branchId: ..., fullName: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., segment: ..., loyaltyTier: ..., loyaltyPoints: ..., notes: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateCustomerVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.customer_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateProductCategory
You can execute the `CreateProductCategory` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateProductCategory(options?: useDataConnectMutationOptions<CreateProductCategoryData, FirebaseError, CreateProductCategoryVariables>): UseDataConnectMutationResult<CreateProductCategoryData, CreateProductCategoryVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateProductCategory(dc: DataConnect, options?: useDataConnectMutationOptions<CreateProductCategoryData, FirebaseError, CreateProductCategoryVariables>): UseDataConnectMutationResult<CreateProductCategoryData, CreateProductCategoryVariables>;
```

### Variables
The `CreateProductCategory` Mutation requires an argument of type `CreateProductCategoryVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface CreateProductCategoryVariables {
  businessId: UUIDString;
  name: string;
  description?: string | null;
  isActive: boolean;
}
```
### Return Type
Recall that calling the `CreateProductCategory` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateProductCategory` Mutation is of type `CreateProductCategoryData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateProductCategoryData {
  productCategory_insert: ProductCategory_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateProductCategory`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateProductCategoryVariables } from '@dataconnect/generated';
import { useCreateProductCategory } from '@dataconnect/generated/react'

export default function CreateProductCategoryComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateProductCategory();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateProductCategory(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateProductCategory(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateProductCategory(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateProductCategory` Mutation requires an argument of type `CreateProductCategoryVariables`:
  const createProductCategoryVars: CreateProductCategoryVariables = {
    businessId: ..., 
    name: ..., 
    description: ..., // optional
    isActive: ..., 
  };
  mutation.mutate(createProductCategoryVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., name: ..., description: ..., isActive: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createProductCategoryVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.productCategory_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateProductCategory
You can execute the `UpdateProductCategory` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateProductCategory(options?: useDataConnectMutationOptions<UpdateProductCategoryData, FirebaseError, UpdateProductCategoryVariables>): UseDataConnectMutationResult<UpdateProductCategoryData, UpdateProductCategoryVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateProductCategory(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateProductCategoryData, FirebaseError, UpdateProductCategoryVariables>): UseDataConnectMutationResult<UpdateProductCategoryData, UpdateProductCategoryVariables>;
```

### Variables
The `UpdateProductCategory` Mutation requires an argument of type `UpdateProductCategoryVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateProductCategoryVariables {
  id: UUIDString;
  name: string;
  description?: string | null;
  isActive: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that calling the `UpdateProductCategory` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateProductCategory` Mutation is of type `UpdateProductCategoryData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateProductCategoryData {
  productCategory_update?: ProductCategory_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateProductCategory`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateProductCategoryVariables } from '@dataconnect/generated';
import { useUpdateProductCategory } from '@dataconnect/generated/react'

export default function UpdateProductCategoryComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateProductCategory();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateProductCategory(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateProductCategory(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateProductCategory(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateProductCategory` Mutation requires an argument of type `UpdateProductCategoryVariables`:
  const updateProductCategoryVars: UpdateProductCategoryVariables = {
    id: ..., 
    name: ..., 
    description: ..., // optional
    isActive: ..., 
    updatedAt: ..., 
  };
  mutation.mutate(updateProductCategoryVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., name: ..., description: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateProductCategoryVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.productCategory_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateProduct
You can execute the `CreateProduct` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateProduct(options?: useDataConnectMutationOptions<CreateProductData, FirebaseError, CreateProductVariables>): UseDataConnectMutationResult<CreateProductData, CreateProductVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateProduct(dc: DataConnect, options?: useDataConnectMutationOptions<CreateProductData, FirebaseError, CreateProductVariables>): UseDataConnectMutationResult<CreateProductData, CreateProductVariables>;
```

### Variables
The `CreateProduct` Mutation requires an argument of type `CreateProductVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateProduct` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateProduct` Mutation is of type `CreateProductData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateProductData {
  product_insert: Product_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateProduct`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateProductVariables } from '@dataconnect/generated';
import { useCreateProduct } from '@dataconnect/generated/react'

export default function CreateProductComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateProduct();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateProduct(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateProduct(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateProduct(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateProduct` Mutation requires an argument of type `CreateProductVariables`:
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
  mutation.mutate(createProductVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., branchId: ..., categoryId: ..., name: ..., sku: ..., barcode: ..., description: ..., brand: ..., unit: ..., productType: ..., costPrice: ..., sellingPrice: ..., taxRate: ..., taxInclusive: ..., hsnCode: ..., taxClassification: ..., imageUrl: ..., variantsJson: ..., isActive: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createProductVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.product_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateProduct
You can execute the `UpdateProduct` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateProduct(options?: useDataConnectMutationOptions<UpdateProductData, FirebaseError, UpdateProductVariables>): UseDataConnectMutationResult<UpdateProductData, UpdateProductVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateProduct(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateProductData, FirebaseError, UpdateProductVariables>): UseDataConnectMutationResult<UpdateProductData, UpdateProductVariables>;
```

### Variables
The `UpdateProduct` Mutation requires an argument of type `UpdateProductVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateProduct` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateProduct` Mutation is of type `UpdateProductData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateProductData {
  product_update?: Product_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateProduct`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateProductVariables } from '@dataconnect/generated';
import { useUpdateProduct } from '@dataconnect/generated/react'

export default function UpdateProductComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateProduct();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateProduct(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateProduct(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateProduct(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateProduct` Mutation requires an argument of type `UpdateProductVariables`:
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
  mutation.mutate(updateProductVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., branchId: ..., categoryId: ..., name: ..., sku: ..., barcode: ..., description: ..., brand: ..., unit: ..., productType: ..., costPrice: ..., sellingPrice: ..., taxRate: ..., taxInclusive: ..., hsnCode: ..., taxClassification: ..., imageUrl: ..., variantsJson: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateProductVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.product_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateSupplier
You can execute the `CreateSupplier` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateSupplier(options?: useDataConnectMutationOptions<CreateSupplierData, FirebaseError, CreateSupplierVariables>): UseDataConnectMutationResult<CreateSupplierData, CreateSupplierVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateSupplier(dc: DataConnect, options?: useDataConnectMutationOptions<CreateSupplierData, FirebaseError, CreateSupplierVariables>): UseDataConnectMutationResult<CreateSupplierData, CreateSupplierVariables>;
```

### Variables
The `CreateSupplier` Mutation requires an argument of type `CreateSupplierVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateSupplier` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateSupplier` Mutation is of type `CreateSupplierData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateSupplierData {
  supplier_insert: Supplier_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateSupplier`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateSupplierVariables } from '@dataconnect/generated';
import { useCreateSupplier } from '@dataconnect/generated/react'

export default function CreateSupplierComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateSupplier();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateSupplier(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateSupplier(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateSupplier(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateSupplier` Mutation requires an argument of type `CreateSupplierVariables`:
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
  mutation.mutate(createSupplierVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., branchId: ..., companyName: ..., contactPerson: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., taxIdentifier: ..., notes: ..., isActive: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createSupplierVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.supplier_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateSupplier
You can execute the `UpdateSupplier` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateSupplier(options?: useDataConnectMutationOptions<UpdateSupplierData, FirebaseError, UpdateSupplierVariables>): UseDataConnectMutationResult<UpdateSupplierData, UpdateSupplierVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateSupplier(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateSupplierData, FirebaseError, UpdateSupplierVariables>): UseDataConnectMutationResult<UpdateSupplierData, UpdateSupplierVariables>;
```

### Variables
The `UpdateSupplier` Mutation requires an argument of type `UpdateSupplierVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateSupplier` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateSupplier` Mutation is of type `UpdateSupplierData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateSupplierData {
  supplier_update?: Supplier_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateSupplier`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateSupplierVariables } from '@dataconnect/generated';
import { useUpdateSupplier } from '@dataconnect/generated/react'

export default function UpdateSupplierComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateSupplier();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateSupplier(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateSupplier(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateSupplier(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateSupplier` Mutation requires an argument of type `UpdateSupplierVariables`:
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
  mutation.mutate(updateSupplierVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., branchId: ..., companyName: ..., contactPerson: ..., phone: ..., email: ..., addressLine1: ..., city: ..., state: ..., postalCode: ..., country: ..., taxIdentifier: ..., notes: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateSupplierVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.supplier_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateGstRegistration
You can execute the `CreateGstRegistration` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateGstRegistration(options?: useDataConnectMutationOptions<CreateGstRegistrationData, FirebaseError, CreateGstRegistrationVariables>): UseDataConnectMutationResult<CreateGstRegistrationData, CreateGstRegistrationVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateGstRegistration(dc: DataConnect, options?: useDataConnectMutationOptions<CreateGstRegistrationData, FirebaseError, CreateGstRegistrationVariables>): UseDataConnectMutationResult<CreateGstRegistrationData, CreateGstRegistrationVariables>;
```

### Variables
The `CreateGstRegistration` Mutation requires an argument of type `CreateGstRegistrationVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateGstRegistration` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateGstRegistration` Mutation is of type `CreateGstRegistrationData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateGstRegistrationData {
  gstRegistration_insert: GstRegistration_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateGstRegistration`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateGstRegistrationVariables } from '@dataconnect/generated';
import { useCreateGstRegistration } from '@dataconnect/generated/react'

export default function CreateGstRegistrationComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateGstRegistration();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateGstRegistration(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateGstRegistration(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateGstRegistration(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateGstRegistration` Mutation requires an argument of type `CreateGstRegistrationVariables`:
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
  mutation.mutate(createGstRegistrationVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., gstin: ..., legalName: ..., registrationType: ..., state: ..., addressLine1: ..., city: ..., postalCode: ..., isDefault: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createGstRegistrationVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.gstRegistration_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateGstRegistration
You can execute the `UpdateGstRegistration` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateGstRegistration(options?: useDataConnectMutationOptions<UpdateGstRegistrationData, FirebaseError, UpdateGstRegistrationVariables>): UseDataConnectMutationResult<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateGstRegistration(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateGstRegistrationData, FirebaseError, UpdateGstRegistrationVariables>): UseDataConnectMutationResult<UpdateGstRegistrationData, UpdateGstRegistrationVariables>;
```

### Variables
The `UpdateGstRegistration` Mutation requires an argument of type `UpdateGstRegistrationVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateGstRegistration` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateGstRegistration` Mutation is of type `UpdateGstRegistrationData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateGstRegistrationData {
  gstRegistration_update?: GstRegistration_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateGstRegistration`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateGstRegistrationVariables } from '@dataconnect/generated';
import { useUpdateGstRegistration } from '@dataconnect/generated/react'

export default function UpdateGstRegistrationComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateGstRegistration();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateGstRegistration(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateGstRegistration(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateGstRegistration(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateGstRegistration` Mutation requires an argument of type `UpdateGstRegistrationVariables`:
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
  mutation.mutate(updateGstRegistrationVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., gstin: ..., legalName: ..., registrationType: ..., state: ..., addressLine1: ..., city: ..., postalCode: ..., isDefault: ..., isActive: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateGstRegistrationVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.gstRegistration_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DeleteGstRegistration
You can execute the `DeleteGstRegistration` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useDeleteGstRegistration(options?: useDataConnectMutationOptions<DeleteGstRegistrationData, FirebaseError, DeleteGstRegistrationVariables>): UseDataConnectMutationResult<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDeleteGstRegistration(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteGstRegistrationData, FirebaseError, DeleteGstRegistrationVariables>): UseDataConnectMutationResult<DeleteGstRegistrationData, DeleteGstRegistrationVariables>;
```

### Variables
The `DeleteGstRegistration` Mutation requires an argument of type `DeleteGstRegistrationVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DeleteGstRegistrationVariables {
  id: UUIDString;
}
```
### Return Type
Recall that calling the `DeleteGstRegistration` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DeleteGstRegistration` Mutation is of type `DeleteGstRegistrationData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DeleteGstRegistrationData {
  gstRegistration_delete?: GstRegistration_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DeleteGstRegistration`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DeleteGstRegistrationVariables } from '@dataconnect/generated';
import { useDeleteGstRegistration } from '@dataconnect/generated/react'

export default function DeleteGstRegistrationComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDeleteGstRegistration();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDeleteGstRegistration(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteGstRegistration(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDeleteGstRegistration(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDeleteGstRegistration` Mutation requires an argument of type `DeleteGstRegistrationVariables`:
  const deleteGstRegistrationVars: DeleteGstRegistrationVariables = {
    id: ..., 
  };
  mutation.mutate(deleteGstRegistrationVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(deleteGstRegistrationVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.gstRegistration_delete);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## DismissPlatformAnnouncement
You can execute the `DismissPlatformAnnouncement` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useDismissPlatformAnnouncement(options?: useDataConnectMutationOptions<DismissPlatformAnnouncementData, FirebaseError, DismissPlatformAnnouncementVariables>): UseDataConnectMutationResult<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useDismissPlatformAnnouncement(dc: DataConnect, options?: useDataConnectMutationOptions<DismissPlatformAnnouncementData, FirebaseError, DismissPlatformAnnouncementVariables>): UseDataConnectMutationResult<DismissPlatformAnnouncementData, DismissPlatformAnnouncementVariables>;
```

### Variables
The `DismissPlatformAnnouncement` Mutation requires an argument of type `DismissPlatformAnnouncementVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface DismissPlatformAnnouncementVariables {
  announcementId: UUIDString;
  userId: UUIDString;
  businessId: UUIDString;
}
```
### Return Type
Recall that calling the `DismissPlatformAnnouncement` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `DismissPlatformAnnouncement` Mutation is of type `DismissPlatformAnnouncementData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface DismissPlatformAnnouncementData {
  announcementDismissal_insert: AnnouncementDismissal_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `DismissPlatformAnnouncement`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, DismissPlatformAnnouncementVariables } from '@dataconnect/generated';
import { useDismissPlatformAnnouncement } from '@dataconnect/generated/react'

export default function DismissPlatformAnnouncementComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useDismissPlatformAnnouncement();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useDismissPlatformAnnouncement(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDismissPlatformAnnouncement(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useDismissPlatformAnnouncement(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useDismissPlatformAnnouncement` Mutation requires an argument of type `DismissPlatformAnnouncementVariables`:
  const dismissPlatformAnnouncementVars: DismissPlatformAnnouncementVariables = {
    announcementId: ..., 
    userId: ..., 
    businessId: ..., 
  };
  mutation.mutate(dismissPlatformAnnouncementVars);
  // Variables can be defined inline as well.
  mutation.mutate({ announcementId: ..., userId: ..., businessId: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(dismissPlatformAnnouncementVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.announcementDismissal_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateOnlineShop
You can execute the `CreateOnlineShop` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateOnlineShop(options?: useDataConnectMutationOptions<CreateOnlineShopData, FirebaseError, CreateOnlineShopVariables>): UseDataConnectMutationResult<CreateOnlineShopData, CreateOnlineShopVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateOnlineShop(dc: DataConnect, options?: useDataConnectMutationOptions<CreateOnlineShopData, FirebaseError, CreateOnlineShopVariables>): UseDataConnectMutationResult<CreateOnlineShopData, CreateOnlineShopVariables>;
```

### Variables
The `CreateOnlineShop` Mutation requires an argument of type `CreateOnlineShopVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateOnlineShop` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateOnlineShop` Mutation is of type `CreateOnlineShopData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateOnlineShopData {
  onlineShop_insert: OnlineShop_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateOnlineShop`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateOnlineShopVariables } from '@dataconnect/generated';
import { useCreateOnlineShop } from '@dataconnect/generated/react'

export default function CreateOnlineShopComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateOnlineShop();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateOnlineShop(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateOnlineShop(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateOnlineShop(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateOnlineShop` Mutation requires an argument of type `CreateOnlineShopVariables`:
  const createOnlineShopVars: CreateOnlineShopVariables = {
    businessId: ..., 
    slug: ..., 
    shopName: ..., 
    fulfillmentBranchId: ..., 
    logoUrl: ..., // optional
    bannerUrl: ..., // optional
    deliveryConfigJson: ..., // optional
  };
  mutation.mutate(createOnlineShopVars);
  // Variables can be defined inline as well.
  mutation.mutate({ businessId: ..., slug: ..., shopName: ..., fulfillmentBranchId: ..., logoUrl: ..., bannerUrl: ..., deliveryConfigJson: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createOnlineShopVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.onlineShop_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateOnlineShop
You can execute the `UpdateOnlineShop` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateOnlineShop(options?: useDataConnectMutationOptions<UpdateOnlineShopData, FirebaseError, UpdateOnlineShopVariables>): UseDataConnectMutationResult<UpdateOnlineShopData, UpdateOnlineShopVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateOnlineShop(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateOnlineShopData, FirebaseError, UpdateOnlineShopVariables>): UseDataConnectMutationResult<UpdateOnlineShopData, UpdateOnlineShopVariables>;
```

### Variables
The `UpdateOnlineShop` Mutation requires an argument of type `UpdateOnlineShopVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `UpdateOnlineShop` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateOnlineShop` Mutation is of type `UpdateOnlineShopData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateOnlineShopData {
  onlineShop_update?: OnlineShop_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateOnlineShop`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateOnlineShopVariables } from '@dataconnect/generated';
import { useUpdateOnlineShop } from '@dataconnect/generated/react'

export default function UpdateOnlineShopComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateOnlineShop();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateOnlineShop(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateOnlineShop(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateOnlineShop(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateOnlineShop` Mutation requires an argument of type `UpdateOnlineShopVariables`:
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
  mutation.mutate(updateOnlineShopVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., slug: ..., shopName: ..., fulfillmentBranchId: ..., logoUrl: ..., bannerUrl: ..., deliveryConfigJson: ..., isEnabled: ..., isPublished: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateOnlineShopVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.onlineShop_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateOnlineShopStatus
You can execute the `UpdateOnlineShopStatus` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateOnlineShopStatus(options?: useDataConnectMutationOptions<UpdateOnlineShopStatusData, FirebaseError, UpdateOnlineShopStatusVariables>): UseDataConnectMutationResult<UpdateOnlineShopStatusData, UpdateOnlineShopStatusVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateOnlineShopStatus(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateOnlineShopStatusData, FirebaseError, UpdateOnlineShopStatusVariables>): UseDataConnectMutationResult<UpdateOnlineShopStatusData, UpdateOnlineShopStatusVariables>;
```

### Variables
The `UpdateOnlineShopStatus` Mutation requires an argument of type `UpdateOnlineShopStatusVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateOnlineShopStatusVariables {
  id: UUIDString;
  isEnabled: boolean;
  isPublished: boolean;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that calling the `UpdateOnlineShopStatus` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateOnlineShopStatus` Mutation is of type `UpdateOnlineShopStatusData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateOnlineShopStatusData {
  onlineShop_update?: OnlineShop_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateOnlineShopStatus`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateOnlineShopStatusVariables } from '@dataconnect/generated';
import { useUpdateOnlineShopStatus } from '@dataconnect/generated/react'

export default function UpdateOnlineShopStatusComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateOnlineShopStatus();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateOnlineShopStatus(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateOnlineShopStatus(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateOnlineShopStatus(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateOnlineShopStatus` Mutation requires an argument of type `UpdateOnlineShopStatusVariables`:
  const updateOnlineShopStatusVars: UpdateOnlineShopStatusVariables = {
    id: ..., 
    isEnabled: ..., 
    isPublished: ..., 
    updatedAt: ..., 
  };
  mutation.mutate(updateOnlineShopStatusVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., isEnabled: ..., isPublished: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateOnlineShopStatusVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.onlineShop_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## PublishProduct
You can execute the `PublishProduct` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
usePublishProduct(options?: useDataConnectMutationOptions<PublishProductData, FirebaseError, PublishProductVariables>): UseDataConnectMutationResult<PublishProductData, PublishProductVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
usePublishProduct(dc: DataConnect, options?: useDataConnectMutationOptions<PublishProductData, FirebaseError, PublishProductVariables>): UseDataConnectMutationResult<PublishProductData, PublishProductVariables>;
```

### Variables
The `PublishProduct` Mutation requires an argument of type `PublishProductVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface PublishProductVariables {
  id: UUIDString;
  isPublished: boolean;
  publishedAt?: TimestampString | null;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that calling the `PublishProduct` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `PublishProduct` Mutation is of type `PublishProductData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface PublishProductData {
  product_update?: Product_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `PublishProduct`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, PublishProductVariables } from '@dataconnect/generated';
import { usePublishProduct } from '@dataconnect/generated/react'

export default function PublishProductComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = usePublishProduct();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = usePublishProduct(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = usePublishProduct(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = usePublishProduct(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `usePublishProduct` Mutation requires an argument of type `PublishProductVariables`:
  const publishProductVars: PublishProductVariables = {
    id: ..., 
    isPublished: ..., 
    publishedAt: ..., // optional
    updatedAt: ..., 
  };
  mutation.mutate(publishProductVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., isPublished: ..., publishedAt: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(publishProductVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.product_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## CreateInventoryReservation
You can execute the `CreateInventoryReservation` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useCreateInventoryReservation(options?: useDataConnectMutationOptions<CreateInventoryReservationData, FirebaseError, CreateInventoryReservationVariables>): UseDataConnectMutationResult<CreateInventoryReservationData, CreateInventoryReservationVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useCreateInventoryReservation(dc: DataConnect, options?: useDataConnectMutationOptions<CreateInventoryReservationData, FirebaseError, CreateInventoryReservationVariables>): UseDataConnectMutationResult<CreateInventoryReservationData, CreateInventoryReservationVariables>;
```

### Variables
The `CreateInventoryReservation` Mutation requires an argument of type `CreateInventoryReservationVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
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
Recall that calling the `CreateInventoryReservation` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `CreateInventoryReservation` Mutation is of type `CreateInventoryReservationData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface CreateInventoryReservationData {
  inventoryReservation_insert: InventoryReservation_Key;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `CreateInventoryReservation`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, CreateInventoryReservationVariables } from '@dataconnect/generated';
import { useCreateInventoryReservation } from '@dataconnect/generated/react'

export default function CreateInventoryReservationComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useCreateInventoryReservation();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useCreateInventoryReservation(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateInventoryReservation(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useCreateInventoryReservation(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useCreateInventoryReservation` Mutation requires an argument of type `CreateInventoryReservationVariables`:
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
  mutation.mutate(createInventoryReservationVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., businessId: ..., branchId: ..., productId: ..., saleOrderId: ..., saleItemId: ..., quantity: ..., expiresAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(createInventoryReservationVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.inventoryReservation_insert);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## UpdateInventoryReservation
You can execute the `UpdateInventoryReservation` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useUpdateInventoryReservation(options?: useDataConnectMutationOptions<UpdateInventoryReservationData, FirebaseError, UpdateInventoryReservationVariables>): UseDataConnectMutationResult<UpdateInventoryReservationData, UpdateInventoryReservationVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useUpdateInventoryReservation(dc: DataConnect, options?: useDataConnectMutationOptions<UpdateInventoryReservationData, FirebaseError, UpdateInventoryReservationVariables>): UseDataConnectMutationResult<UpdateInventoryReservationData, UpdateInventoryReservationVariables>;
```

### Variables
The `UpdateInventoryReservation` Mutation requires an argument of type `UpdateInventoryReservationVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface UpdateInventoryReservationVariables {
  id: UUIDString;
  status: string;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that calling the `UpdateInventoryReservation` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `UpdateInventoryReservation` Mutation is of type `UpdateInventoryReservationData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface UpdateInventoryReservationData {
  inventoryReservation_update?: InventoryReservation_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `UpdateInventoryReservation`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, UpdateInventoryReservationVariables } from '@dataconnect/generated';
import { useUpdateInventoryReservation } from '@dataconnect/generated/react'

export default function UpdateInventoryReservationComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useUpdateInventoryReservation();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useUpdateInventoryReservation(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateInventoryReservation(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useUpdateInventoryReservation(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useUpdateInventoryReservation` Mutation requires an argument of type `UpdateInventoryReservationVariables`:
  const updateInventoryReservationVars: UpdateInventoryReservationVariables = {
    id: ..., 
    status: ..., 
    updatedAt: ..., 
  };
  mutation.mutate(updateInventoryReservationVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., status: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(updateInventoryReservationVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.inventoryReservation_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

## ReleaseInventoryReservation
You can execute the `ReleaseInventoryReservation` Mutation using the `UseMutationResult` object returned by the following Mutation hook function (which is defined in [dataconnect-generated/react/index.d.ts](./index.d.ts)):
```javascript
useReleaseInventoryReservation(options?: useDataConnectMutationOptions<ReleaseInventoryReservationData, FirebaseError, ReleaseInventoryReservationVariables>): UseDataConnectMutationResult<ReleaseInventoryReservationData, ReleaseInventoryReservationVariables>;
```
You can also pass in a `DataConnect` instance to the Mutation hook function.
```javascript
useReleaseInventoryReservation(dc: DataConnect, options?: useDataConnectMutationOptions<ReleaseInventoryReservationData, FirebaseError, ReleaseInventoryReservationVariables>): UseDataConnectMutationResult<ReleaseInventoryReservationData, ReleaseInventoryReservationVariables>;
```

### Variables
The `ReleaseInventoryReservation` Mutation requires an argument of type `ReleaseInventoryReservationVariables`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:

```javascript
export interface ReleaseInventoryReservationVariables {
  id: UUIDString;
  updatedAt: TimestampString;
}
```
### Return Type
Recall that calling the `ReleaseInventoryReservation` Mutation hook function returns a `UseMutationResult` object. This object holds the state of your Mutation, including whether the Mutation is loading, has completed, or has succeeded/failed, among other things.

To check the status of a Mutation, use the `UseMutationResult.status` field. You can also check for pending / success / error status using the `UseMutationResult.isPending`, `UseMutationResult.isSuccess`, and `UseMutationResult.isError` fields.

To execute the Mutation, call `UseMutationResult.mutate()`. This function executes the Mutation, but does not return the data from the Mutation.

To access the data returned by a Mutation, use the `UseMutationResult.data` field. The data for the `ReleaseInventoryReservation` Mutation is of type `ReleaseInventoryReservationData`, which is defined in [dataconnect-generated/index.d.ts](../index.d.ts). It has the following fields:
```javascript
export interface ReleaseInventoryReservationData {
  inventoryReservation_update?: InventoryReservation_Key | null;
}
```

To learn more about the `UseMutationResult` object, see the [TanStack React Query documentation](https://tanstack.com/query/v5/docs/framework/react/reference/useMutation).

### Using `ReleaseInventoryReservation`'s Mutation hook function

```javascript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, ReleaseInventoryReservationVariables } from '@dataconnect/generated';
import { useReleaseInventoryReservation } from '@dataconnect/generated/react'

export default function ReleaseInventoryReservationComponent() {
  // Call the Mutation hook function to get a `UseMutationResult` object which holds the state of your Mutation.
  const mutation = useReleaseInventoryReservation();

  // You can also pass in a `DataConnect` instance to the Mutation hook function.
  const dataConnect = getDataConnect(connectorConfig);
  const mutation = useReleaseInventoryReservation(dataConnect);

  // You can also pass in a `useDataConnectMutationOptions` object to the Mutation hook function.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useReleaseInventoryReservation(options);

  // You can also pass both a `DataConnect` instance and a `useDataConnectMutationOptions` object.
  const dataConnect = getDataConnect(connectorConfig);
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  const mutation = useReleaseInventoryReservation(dataConnect, options);

  // After calling the Mutation hook function, you must call `UseMutationResult.mutate()` to execute the Mutation.
  // The `useReleaseInventoryReservation` Mutation requires an argument of type `ReleaseInventoryReservationVariables`:
  const releaseInventoryReservationVars: ReleaseInventoryReservationVariables = {
    id: ..., 
    updatedAt: ..., 
  };
  mutation.mutate(releaseInventoryReservationVars);
  // Variables can be defined inline as well.
  mutation.mutate({ id: ..., updatedAt: ..., });

  // You can also pass in a `useDataConnectMutationOptions` object to `UseMutationResult.mutate()`.
  const options = {
    onSuccess: () => { console.log('Mutation succeeded!'); }
  };
  mutation.mutate(releaseInventoryReservationVars, options);

  // Then, you can render your component dynamically based on the status of the Mutation.
  if (mutation.isPending) {
    return <div>Loading...</div>;
  }

  if (mutation.isError) {
    return <div>Error: {mutation.error.message}</div>;
  }

  // If the Mutation is successful, you can access the data returned using the `UseMutationResult.data` field.
  if (mutation.isSuccess) {
    console.log(mutation.data.inventoryReservation_update);
  }
  return <div>Mutation execution {mutation.isSuccess ? 'successful' : 'failed'}!</div>;
}
```

