const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { StandardCheckoutClient, Env, StandardCheckoutPayRequest } = require('@phonepe-pg/pg-sdk-node');

const envPath = path.join(__dirname, '.env');
if (typeof process.loadEnvFile === 'function' && fs.existsSync(envPath)) {
    process.loadEnvFile(envPath);
}

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// PhonePe V2 Credentials from environment variables
const clientId = process.env.PHONEPE_CLIENT_ID;
const clientSecret = process.env.PHONEPE_CLIENT_SECRET;
const clientVersion = Number(process.env.PHONEPE_CLIENT_VERSION || 1);
const env = process.env.PHONEPE_ENV === 'SANDBOX' ? Env.SANDBOX : Env.PRODUCTION;

const client = clientId && clientSecret
    ? StandardCheckoutClient.getInstance(clientId, clientSecret, clientVersion, env)
    : null;

if (!client) {
    console.warn('Warning: PHONEPE_CLIENT_ID and PHONEPE_CLIENT_SECRET are not set. Payment initiation is disabled.');
}

app.post('/create-payment', async (req, res) => {
    try {
        if (!client) {
            return res.status(500).json({ error: 'Payment gateway is not configured on the server.' });
        }

        const { amount, planName } = req.body;
        
        // Generate a unique transaction order ID
        const merchantOrderId = 'TXN' + Date.now();
        
        // Update this URL when you deploy the site to a live domain
        const redirectUrl = process.env.REDIRECT_URL || 'http://localhost:3000/success';

        // Prepare the standard checkout request
        const request = StandardCheckoutPayRequest.builder()
            .merchantOrderId(merchantOrderId)
            .amount(amount * 100) // PhonePe expects amount in paise (1 INR = 100 paise)
            .redirectUrl(redirectUrl)
            .build();
        
        // Call PhonePe V2 API
        const response = await client.pay(request);
        
        if (response.redirectUrl) {
            res.json({ url: response.redirectUrl });
        } else {
            res.status(400).json({ error: 'Failed to initiate payment', details: response });
        }
    } catch (error) {
        console.error("PhonePe V2 Error:", error.message || error);
        res.status(500).json({ 
            error: 'Payment Gateway Error', 
            details: error.message || 'An unknown error occurred.' 
        });
    }
});

app.get('/success', (req, res) => {
    res.send('<h2>Payment Successful!</h2><p>You can close this window and return to the AstroVinod app.</p>');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} with PhonePe V2 Production config`);
});
