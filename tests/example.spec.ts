import { test, expect } from "@playwright/test";

test.describe("GET requests", () => {
  let productId: number;
  let productSlug: string;
  let uniqueTitle: string;

  test.beforeEach(async ({ request }) => {
    const randomNumber = Math.floor(Math.random() * 1_000_000);
    uniqueTitle = "new product " + randomNumber;

    const createProduct = await request.post("/api/v1/products", {
      failOnStatusCode: false,
      data: {
        title: uniqueTitle,
        price: 10,
        description: "A description",
        categoryId: 1,
        images: ["https://placehold.co/600x400"],
      },
    });
    expect(createProduct).toBeOK();

    const json = await createProduct.json();
    productId = json.id;
    productSlug = json.slug;
  });

  test.afterEach(async ({ request }) => {
    if (productId) {
      const deleteProduct = await request.delete(
        `/api/v1/products/${productId}`,
      );
      expect(deleteProduct).toBeOK();
    }
  });

  test("get products should be successful @smoke", async ({ request }) => {
    const response =
      await test.step("Send GET request to get products", async () => {
        return await request.get("/api/v1/products", {
          failOnStatusCode: true,
        });
      });

    await test.step("Verify that the response is successful", async () => {
      expect(response).toBeOK();
    });
  });

  test("get a single product by id", async ({ request }) => {
    const productData = await test.step("Get the product by ID", async () => {
      const getProduct = await request.get(`/api/v1/products/${productId}`, {
        failOnStatusCode: false,
      });
      expect(getProduct).toBeOK();

      return await getProduct.json();
    });

    await test.step("Verify that the product details match the expected data", async () => {
      expect(productData).toMatchObject({
        title: uniqueTitle,
        price: 10,
        description: "A description",
        category: { id: 1 },
        images: ["https://placehold.co/600x400"],
      });
    });
  });

  test("get products related by id - should return a list of related products @smoke", async ({
    request,
  }) => {
    const relatedList =
      await test.step("Get related products by ID", async () => {
        const getRelated = await request.get(
          `/api/v1/products/${productId}/related`,
          {
            failOnStatusCode: false,
          },
        );
        expect(getRelated).toBeOK();

        return await getRelated.json();
      });

    await test.step("Verify that list of related product is an array", async () => {
      expect(Array.isArray(relatedList)).toBeTruthy(); // прийшов масив
      expect(relatedList.length).toBeGreaterThan(0); // список не пустий

      expect(relatedList[0]).toMatchObject({
        id: expect.any(Number),
        title: expect.any(String),
        price: expect.any(Number),
        description: expect.any(String),
        images: expect.any(Array),
        category: {
          id: 1, // товар належить саме до категорії 1
          name: expect.any(String),
          slug: expect.any(String),
        },
      });
    });
  });

  test("get products related by slug - should return a list of related products", async ({
    request,
  }) => {
    const relatedList =
      await test.step("Get related products by slug", async () => {
        const getRelated = await request.get(
          `/api/v1/products/slug/${productSlug}/related`,
        );
        expect(getRelated).toBeOK();

        return await getRelated.json();
      });

    await test.step("Verify that related products list is an array", async () => {
      expect(Array.isArray(relatedList)).toBeTruthy();
      expect(relatedList.length).toBeGreaterThan(0);

      expect(relatedList[0]).toMatchObject({
        id: expect.any(Number),
        title: expect.any(String),
        slug: expect.any(String),
        price: expect.any(Number),
        description: expect.any(String),
        images: expect.any(Array),
        category: {
          id: 1,
          name: expect.any(String),
          slug: expect.any(String),
        },
      });
    });
  });

  test("get products with pagination - should return 10 products", async ({
    request,
  }) => {
    const productsList =
      await test.step("Fetch products with pagination parameters (offset: 0, limit: 10)", async () => {
        const getProducts = await request.get("/api/v1/products", {
          params: {
            offset: 0,
            limit: 10,
          },
        });

        expect(getProducts).toBeOK();
        return await getProducts.json();
      });

    await test.step("Verify that the response is an array containing exactly 10 products", async () => {
      expect(Array.isArray(productsList)).toBeTruthy();
      expect(productsList.length).toBe(10);
    });
  });
}); // Тут коректно закривається блок test.describe

// Наступні тести йдуть окремо (поза describe), що є абсолютно валідним для Playwright
test("create product should be successful @smoke", async ({ request }) => {
  const response =
    await test.step("Send POST request to create a product", async () => {
      const randomNumber = Math.floor(Math.random() * 1_000_000);
      const uniqueTitle = "new product " + randomNumber;

      return await request.post("/api/v1/products", {
        failOnStatusCode: false,
        data: {
          title: uniqueTitle,
          price: 10,
          description: "A description",
          categoryId: 1,
          images: ["https://placehold.co/600x400"],
        },
      });
    });

  await test.step("Verify that the product was created successfully", async () => {
    expect(response).toBeOK();
  });
});

test("update product should be successful @smoke", async ({ request }) => {
  const randomNumber = Math.floor(Math.random() * 1_000_000);
  const initialTitle = `New Product ` + randomNumber;
  const updatedTitle = `Updated Product ` + randomNumber;

  const productId = await test.step("Create an initial product", async () => {
    const createProduct = await request.post("/api/v1/products/", {
      data: {
        title: initialTitle,
        price: 10,
        description: "A description",
        categoryId: 1,
        images: ["https://placehold.co/600x400"],
      },
      failOnStatusCode: true,
    });

    const json = await createProduct.json();
    return json.id;
  });

  await test.step("Update the product and verify the response", async () => {
    const updateProduct = await request.put(`/api/v1/products/${productId}`, {
      data: {
        title: updatedTitle,
        price: 20,
        description: "A description",
        categoryId: 1,
        images: ["https://placehold.co/600x400"],
      },
    });
    expect(updateProduct).toBeOK();

    const updated = await updateProduct.json();
    expect(updated).toHaveProperty("title", updatedTitle);
    expect(updated).toHaveProperty("price", 20);
  });

  await test.step("Fetch the product via GET and verify persisted changes", async () => {
    const check = await request.get(`/api/v1/products/${productId}`);
    expect(check.ok()).toBeTruthy();

    const checkJson = await check.json();
    expect(checkJson).toHaveProperty("title", updatedTitle);
    expect(checkJson).toHaveProperty("price", 20);
    expect(checkJson.slug).toContain("updated-product");
  });
});

test("delete product - should be successful @smoke", async ({ request }) => {
  const productId = await test.step("Create a product to delete", async () => {
    const randomNumber = Math.floor(Math.random() * 1_000_000);
    const uniqueTitle = `New Product` + randomNumber;

    const createProduct = await request.post("/api/v1/products/", {
      data: {
        title: uniqueTitle,
        price: 10,
        description: "A description",
        categoryId: 1,
        images: ["https://placehold.co/600x400"],
      },
      failOnStatusCode: true,
    });

    const json = await createProduct.json();
    return json.id;
  });

  await test.step("Delete the created product and verify the response", async () => {
    const deleteProduct = await request.delete(`/api/v1/products/${productId}`);
    expect(deleteProduct).toBeOK();

    const deleteResult = await deleteProduct.json();
    expect(deleteResult).toBe(true);
  });

  await test.step("Verify the product is no longer accessible via GET", async () => {
    const checkDeleted = await request.get(`/api/v1/products/${productId}`, {
      failOnStatusCode: false,
    });
    expect(checkDeleted.status()).toBe(400);
  });
});

test.skip('skipped test example', async () => {
  expect(1 + 1).toBe(2); 
});

test.fixme('broken test that needs a fix', async () => {
  expect(1 + 1).toBe(5); 
});

test.fail('test that is expected to fail', async () => {
  expect(1 + 1).toBe(5); 
});

//test.only('only this test will run', async () => {
  //expect(1 + 1).toBe(2);
//});
