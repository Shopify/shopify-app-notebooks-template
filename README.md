# Shopify App Template - Jupyter Notebooks + ShopifyQL

This is a template that makes straightforward to run a Jupyter Notebook locally and start analyzing data using our py package `shopifyql`.

For more info about setting up an app using Shopify CLI follow [these steps](https://shopify.dev/docs/apps/getting-started/create).


## Quick start

### Prerequisites

Before you begin, you'll need the following:

1. **Node.js**: [Download and install](https://nodejs.org/en/download/) it if you haven't already.
2. **Shopify Partner Account**: [Create an account](https://partners.shopify.com/signup) if you don't have one.
3. **Test Store**: Set up either a [development store](https://help.shopify.com/en/partners/dashboard/development-stores#create-a-development-store) or a [Shopify Plus sandbox store](https://help.shopify.com/en/partners/dashboard/managing-stores/plus-sandbox-store) for testing your app.
4. **Shopify CLI**: [Download and install](https://shopify.dev/docs/apps/tools/cli/getting-started) it if you haven't already.
```shell
npm install -g @shopify/cli@latest
```

### Setup

```shell
shopify app init --template=https://github.com/Shopify/shopify-app-notebooks-template
```

### Local Development

```shell
shopify app dev
```


Local development is powered by [the Shopify CLI](https://shopify.dev/docs/apps/tools/cli). It logs into your partners account, connects to an app, provides environment variables, updates remote config, creates a tunnel and provides commands to generate extensions.

Additionally this template will setup a python 3.11 environment with all dependencies needed to run our `shopifyql` package inside Jupyter notebooks.