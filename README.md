# context-playground
This is a strong internship project because it teaches the most important skill in modern AI applications: getting the right information into the model at the right time, which is often more important than the model itself.


Imagine you have 100 PDFs, company policies, contracts, manuals, and notes.

Normally, if you ask an AI a question, it can't read all 100 documents at once because there is too much information.

Context Playground is a tool that helps developers understand how AI chooses which information to read before answering.

Simple Example

You upload:

Employee Handbook

Leave Policy

HR Rules

Company Guidelines

Then ask:

"How many annual leave days do employees get?"

The app will:

Search all uploaded documents.

Find the most relevant sections.

Send only those sections to the AI.

Show the answer.

Why is it called "Context Playground"?

Because users can experiment with different ways of providing information to the AI.

For example:

Strategy A

Send only the top 3 matching paragraphs.

Result:

Fast

Cheap

May miss important details

Strategy B

Send the top 10 matching paragraphs.

Result:

More accurate

More expensive

More context

The user can compare both answers side by side.

What can users control?

1. Chunk Size

How documents are split.

Example:

A 100-page PDF can be split into:

Small chunks (200 words)

Medium chunks (500 words)

Large chunks (1000 words)

Users can see how chunk size affects answer quality.

2. Top-K Retrieval

How many relevant chunks are sent to the AI.

Example:

Top 3 results

Top 5 results

Top 10 results

Users compare which gives the best answer.

3. Memory Strategy

How much previous conversation is remembered.

Example:

User asks:

Tell me about the leave policy.

Then asks:

What about maternity leave?

Different memory settings produce different answers.

Who would use it?

AI engineers

Students learning RAG

Developers building chatbots

Companies building internal AI assistants

One-line explanation

"Context Playground is a laboratory for testing how AI finds, remembers, and uses information from documents before generating answers."
