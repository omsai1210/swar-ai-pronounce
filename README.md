# Swar AI Pronunciation Coach

A real-time pronunciation coach application that uses AI to provide immediate feedback on language learning. Built with React, Vite, and Google's Gemini API.

## Features

- **Real-time Feedback**: Get instant analysis of your pronunciation.
- **AI-Powered Analysis**: Uses Gemini API to detect subtle pronunciation nuances.
- **Progress Tracking**: Track your scores and improvement over time.
- **Multi-language Support**: Practice pronunciation in multiple supported languages.
- **Minimal Pairs**: Targeted practice for difficult sound distinctions.

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript
- **Styling**: Tailwind CSS (via CDN), custom CSS
- **AI Integration**: Google GenAI SDK (`@google/genai`)
- **Visualizations**: Recharts

## Prerequisites

- Node.js (v18 or higher recommended)
- A Google Gemini API Key

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd swar-ai-pronounce
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure Environment Variables:
   - Create a `.env.local` file in the root directory.
   - Add your Gemini API key:
     ```
     GEMINI_API_KEY=your_api_key_here
     ```

## Running Locally

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Building for Production

To build the application for production:

```bash
npm run build
```

The output will be in the `dist/` directory.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
