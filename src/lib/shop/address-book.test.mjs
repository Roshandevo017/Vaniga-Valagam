import test from "node:test";
import assert from "node:assert/strict";
import {
  deleteAddressFromList,
  parseCustomerPreferencesAndAddresses,
  serializeCustomerPreferencesAndAddresses,
  setDefaultAddressInList,
  upsertAddressInList,
  validateAddressInput,
} from "./address-book.js";

test("parseCustomerPreferencesAndAddresses synthesizes default address for existing legacy customers", () => {
  const legacyCustomer = {
    fullName: "Arjun Kumar",
    phone: "+919876543210",
    addressLine1: "42 Gandhi Road",
    city: "Madurai",
    state: "Tamil Nadu",
    postalCode: "625001",
  };
  const { addresses, preferences } = parseCustomerPreferencesAndAddresses(null, legacyCustomer);
  assert.equal(addresses.length, 1);
  assert.equal(addresses[0].isDefault, true);
  assert.equal(addresses[0].line1, "42 Gandhi Road");
  assert.equal(preferences.orderUpdates, true);
});

test("upsertAddressInList adds, edits, and enforces a single default address", () => {
  const first = upsertAddressInList([], {
    label: "Home",
    fullName: "Meena",
    phone: "+919876500001",
    line1: "10 Lake View",
    city: "Chennai",
    state: "Tamil Nadu",
    postalCode: "600001",
  });
  assert.equal(first.ok, true);
  assert.equal(first.addresses[0].isDefault, true);

  const second = upsertAddressInList(first.addresses, {
    label: "Office",
    fullName: "Meena Work",
    phone: "+919876500002",
    line1: "99 IT Park",
    city: "Chennai",
    state: "Tamil Nadu",
    postalCode: "600096",
    isDefault: true,
  });
  assert.equal(second.ok, true);
  assert.equal(second.addresses.length, 2);
  assert.equal(second.addresses.filter((a) => a.isDefault).length, 1);
  assert.equal(second.addresses.find((a) => a.label === "Office").isDefault, true);

  const edited = upsertAddressInList(second.addresses, {
    ...second.addresses[0],
    line1: "12 Lake View Updated",
  });
  assert.equal(edited.ok, true);
  assert.equal(edited.addresses[0].line1, "12 Lake View Updated");
});

test("setDefaultAddressInList and deleteAddressFromList preserve valid default state", () => {
  const a1 = upsertAddressInList([], {
    id: "a1",
    fullName: "A1",
    phone: "9876543210",
    line1: "Addr 1",
    city: "Madurai",
    state: "TN",
  }).addresses;
  const a2 = upsertAddressInList(a1, {
    id: "a2",
    fullName: "A2",
    phone: "9876543211",
    line1: "Addr 2",
    city: "Theni",
    state: "TN",
    isDefault: false,
  }).addresses;

  const swapped = setDefaultAddressInList(a2, "a2");
  assert.equal(swapped.addresses.find((a) => a.id === "a2").isDefault, true);
  assert.equal(swapped.addresses.find((a) => a.id === "a1").isDefault, false);

  const afterDel = deleteAddressFromList(swapped.addresses, "a2");
  assert.equal(afterDel.addresses.length, 1);
  assert.equal(afterDel.addresses[0].id, "a1");
  assert.equal(afterDel.addresses[0].isDefault, true);
});

test("validateAddressInput rejects incomplete addresses and round-trips through JSON serialization", () => {
  assert.equal(validateAddressInput({ fullName: "A" }).ok, false);
  const { addresses } = upsertAddressInList([], {
    fullName: "Kavya",
    phone: "9876543210",
    line1: "7 Anna Salai",
    city: "Coimbatore",
    state: "Tamil Nadu",
  });
  const json = serializeCustomerPreferencesAndAddresses({ email: true }, { email: true, sms: false, orderUpdates: true }, addresses);
  const parsed = parseCustomerPreferencesAndAddresses(json);
  assert.equal(parsed.addresses.length, 1);
  assert.equal(parsed.addresses[0].city, "Coimbatore");
  assert.equal(parsed.preferences.email, true);
});

test("upsertAddressInList preserves structured fields and addressType HOME/WORK/OTHER", () => {
  const input = {
    addressType: "WORK",
    fullName: "Karthik",
    phone: "9876543210",
    alternatePhone: "9123456780",
    houseNumber: "Flat 4B",
    street: "MG Road",
    area: "Anna Nagar",
    landmark: "Near Metro",
    city: "Chennai",
    district: "Chennai",
    state: "Tamil Nadu",
    postalCode: "600040",
  };
  assert.equal(validateAddressInput(input).ok, true);
  const { ok, addresses } = upsertAddressInList([], input);
  assert.equal(ok, true);
  assert.equal(addresses[0].addressType, "WORK");
  assert.equal(addresses[0].label, "Work");
  assert.equal(addresses[0].alternatePhone, "9123456780");
  assert.equal(addresses[0].houseNumber, "Flat 4B");
  assert.equal(addresses[0].street, "MG Road");
  assert.equal(addresses[0].area, "Anna Nagar");
  assert.equal(addresses[0].landmark, "Near Metro");
  assert.equal(addresses[0].district, "Chennai");
  assert.equal(addresses[0].line1, "Flat 4B, MG Road, Anna Nagar");
});
