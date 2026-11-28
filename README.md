# Sitecore-Utilities
Use "ResetAdminPassword.aspx" file to reset your admin password.
Place this file in the root folder of your Sitecore web application in IIS.
The admin password is hardcoded as 'Password@1234'. You can change this to your preferred password.

PowerShell Script "GeneratePasswordForNonAdminUsers.ps1", which will generate passwords for all non admin users at once.
--------------------------------------------------------------------------------------------------------------------
# FastAPI Backend for Sitecore AI Chatbot (chatbotService.py)
As part of my article “Building an AI-Powered Chatbot for Sitecore with Azure AI, GraphQL, FastAPI, and Redis” 
- https://santosh-kumar.medium.com/building-an-ai-powered-chatbot-for-sitecore-with-azure-ai-graphql-fastapi-and-redis-8147abdaa2b2
I created a lightweight FastAPI-based Python script that demonstrates how to integrate Azure AI with Sitecore through a simple, extensible API layer.

By sharing this script publicly, I contributed a simple but valuable building block that helps the community jumpstart AI-driven chatbot implementations without building the backend wiring from scratch.
--------------------------------------------------------------------------------------------------------------------

# Content Hub C2PA / AI-label warning (ContentHub-C2PA-Warning)
As part of my article “Warn Before You Download: Flagging Missing AI Labels and Content Credentials (C2PA) in Sitecore Content Hub”
- https://learning-sitecore.blogspot.com/2026/11/sitecore-content-hub-dam-c2pa-ai-label-warning.html
I built a reusable Sitecore Content Hub external component that warns people when an asset's "Created With AI" label is missing, or says Yes but the file carries no C2PA Content Credentials. It shows on the asset details page, in the "All download options" and "Custom download" dialogs, and as a small icon next to the field value.

Setup, configuration and troubleshooting: [ContentHub-C2PA-Warning/README.md](ContentHub-C2PA-Warning/README.md)
--------------------------------------------------------------------------------------------------------------------
## License
MIT. See [LICENSE](LICENSE).
